"""Plan efectivo y cupo diario. Los tests puros corren siempre; los de base, contra la branch `test` de Neon."""

import threading
import uuid
from datetime import UTC, date, datetime, timedelta, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlmodel import Session

from accounts.deps import GenerationQuotaDep
from accounts.models import Account, Plan
from accounts.quota import (
    consume_generation,
    daily_limit,
    effective_plan,
    ensure_account,
    next_reset,
    refund_generation,
    usage_day,
    used_on,
)
from auth import AuthUser, get_current_user
from db import get_session

NOW = datetime(2026, 12, 1, 22, 30, tzinfo=UTC)


# --- Sin base ---------------------------------------------------------------------------------------------------


def test_effective_plan():
    user_id = uuid.uuid4()
    assert effective_plan(Account(user_id=user_id), NOW) == Plan.free
    assert effective_plan(Account(user_id=user_id, plan=Plan.pro), NOW) == Plan.pro
    assert effective_plan(Account(user_id=user_id, plan=Plan.pro, plan_expires_at=NOW + timedelta(days=3)), NOW) == Plan.pro
    # Si el pago no se renovó, vuelve sola a free.
    assert effective_plan(Account(user_id=user_id, plan=Plan.pro, plan_expires_at=NOW - timedelta(seconds=1)), NOW) == Plan.free
    assert effective_plan(Account(user_id=user_id, plan=Plan.root), NOW) == Plan.root
    assert effective_plan(Account(user_id=user_id, plan=Plan.root, plan_expires_at=NOW - timedelta(seconds=1)), NOW) == Plan.free


def test_daily_limit_comes_from_settings(monkeypatch):
    from settings import settings

    monkeypatch.setattr(settings, "free_daily_generations", 3)
    monkeypatch.setattr(settings, "pro_daily_generations", 50)
    assert daily_limit(Plan.free) == 3
    assert daily_limit(Plan.pro) == 50
    assert daily_limit(Plan.root) is None


def test_day_and_reset_are_utc():
    assert usage_day(NOW) == date(2026, 12, 1)
    assert next_reset(NOW) == datetime(2026, 12, 2, tzinfo=UTC)
    # 22:30 en Buenos Aires (UTC-3) son las 01:30 UTC: ya cuenta para el día siguiente.
    buenos_aires = datetime(2026, 12, 1, 22, 30, tzinfo=timezone(timedelta(hours=-3)))
    assert usage_day(buenos_aires) == date(2026, 12, 2)
    assert next_reset(buenos_aires) == datetime(2026, 12, 3, tzinfo=UTC)


# --- Con base ---------------------------------------------------------------------------------------------------


def test_consume_until_limit_then_refund(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    day = usage_day(NOW)

    assert [consume_generation(session, user_id, day, 3, NOW) for _ in range(4)] == [1, 2, 3, None]
    assert used_on(session, user_id, day) == 3

    assert refund_generation(session, user_id, day, 3) is True
    assert used_on(session, user_id, day) == 2
    assert consume_generation(session, user_id, day, 3, NOW) == 3


def test_new_day_starts_from_zero(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    today, tomorrow = usage_day(NOW), usage_day(NOW) + timedelta(days=1)
    for _ in range(3):
        consume_generation(session, user_id, today, 3, NOW)
    assert consume_generation(session, user_id, today, 3, NOW) is None
    assert consume_generation(session, user_id, tomorrow, 3, NOW) == 1


def test_refund_never_goes_negative(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    day = usage_day(NOW)
    assert refund_generation(session, user_id, day, 3) is False  # sin fila: no hace nada
    consume_generation(session, user_id, day, 3, NOW)
    assert refund_generation(session, user_id, day, 3) is True
    assert refund_generation(session, user_id, day, 3) is False  # nada que devolver
    assert used_on(session, user_id, day) == 0


def test_refunds_stop_at_the_daily_cap(session):
    """Una falla que el usuario puede provocar (un rechazo) no puede salir gratis siempre: el tope la cobra."""
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    day = usage_day(NOW)
    for _ in range(3):
        consume_generation(session, user_id, day, 5, NOW)
    assert [refund_generation(session, user_id, day, 2) for _ in range(3)] == [True, True, False]
    assert used_on(session, user_id, day) == 1
    # Otro día empieza con el tope entero.
    tomorrow = day + timedelta(days=1)
    consume_generation(session, user_id, tomorrow, 5, NOW)
    assert refund_generation(session, user_id, tomorrow, 2) is True


def test_no_limit_always_consumes_and_keeps_counting(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    day = usage_day(NOW)
    assert [consume_generation(session, user_id, day, None, NOW) for _ in range(5)] == [1, 2, 3, 4, 5]
    assert used_on(session, user_id, day) == 5


def test_zero_limit_blocks_everything(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    assert consume_generation(session, user_id, usage_day(NOW), 0, NOW) is None


def test_ensure_account_is_idempotent_and_keeps_plan(session):
    user_id = uuid.uuid4()
    account = ensure_account(session, user_id, NOW)
    assert account.plan == Plan.free
    account.plan = Plan.pro
    session.add(account)
    session.commit()
    assert ensure_account(session, user_id, NOW).plan == Plan.pro


def test_concurrent_requests_never_exceed_limit(engine):
    """10 pedidos simultáneos con límite 3: pasan exactamente 3. Usa conexiones reales, no la transacción del test."""
    user_id = uuid.uuid4()
    day = usage_day(NOW)
    with Session(engine) as setup:
        ensure_account(setup, user_id, NOW)

    barrier = threading.Barrier(10)
    results: list[int | None] = []
    lock = threading.Lock()

    def worker():
        with Session(engine) as session:
            barrier.wait()
            used = consume_generation(session, user_id, day, 3, NOW)
        with lock:
            results.append(used)

    threads = [threading.Thread(target=worker) for _ in range(10)]
    try:
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=30)
        assert sorted(r for r in results if r is not None) == [1, 2, 3]
        assert results.count(None) == 7
    finally:
        # ON DELETE CASCADE se lleva también las filas de `generation_usage`.
        with Session(engine) as cleanup:
            cleanup.delete(cleanup.get(Account, user_id))
            cleanup.commit()


# --- Por HTTP ---------------------------------------------------------------------------------------------------


def test_account_endpoint_reports_quota(client, session, current_user):
    user = current_user["user"]
    body = client.get("/cuenta").json()
    assert body["plan"] == "free"
    assert body["used_today"] == 0
    assert body["remaining_today"] == body["daily_limit"]

    now = datetime.now(UTC)
    consume_generation(session, user.id, usage_day(now), body["daily_limit"], now)
    body = client.get("/cuenta").json()
    assert body["used_today"] == 1
    assert body["remaining_today"] == body["daily_limit"] - 1
    assert body["resets_at"].startswith(next_reset(now).date().isoformat())


def test_quota_dependency_returns_429_when_exhausted(session, monkeypatch):
    from settings import settings

    monkeypatch.setattr(settings, "free_daily_generations", 2)
    app = FastAPI()

    @app.post("/generar")
    def generate(quota: GenerationQuotaDep):
        return {"used": quota.used, "remaining": quota.remaining}

    user = AuthUser(id=uuid.uuid4())
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: user
    http = TestClient(app)

    assert http.post("/generar").json() == {"used": 1, "remaining": 1}
    assert http.post("/generar").json() == {"used": 2, "remaining": 0}
    response = http.post("/generar")
    assert response.status_code == 429
    detail = response.json()["detail"]
    assert detail["code"] == "daily_limit_reached"
    assert detail["limit"] == 2
    assert detail["plan"] == "free"
    assert int(response.headers["Retry-After"]) > 0
    assert response.headers["RateLimit-Limit"] == "2"
    assert response.headers["RateLimit-Remaining"] == "0"


def test_root_account_has_no_limits(client, session, current_user):
    user = current_user["user"]
    account = ensure_account(session, user.id, datetime.now(UTC))
    account.plan = Plan.root
    session.add(account)
    session.commit()

    now = datetime.now(UTC)
    consume_generation(session, user.id, usage_day(now), None, now)
    body = client.get("/cuenta").json()
    assert body["plan"] == "root"
    assert (body["daily_limit"], body["remaining_today"], body["used_today"]) == (None, None, 1)
    assert (body["monthly_portrait_limit"], body["portraits_remaining"]) == (None, None)


def test_quota_dependency_never_429_for_root(session, monkeypatch):
    from settings import settings

    monkeypatch.setattr(settings, "free_daily_generations", 1)
    app = FastAPI()

    @app.post("/generar")
    def generate(quota: GenerationQuotaDep):
        return {"used": quota.used, "remaining": quota.remaining}

    user = AuthUser(id=uuid.uuid4())
    account = ensure_account(session, user.id, NOW)
    account.plan = Plan.root
    session.add(account)
    session.commit()
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: user
    http = TestClient(app)

    assert [http.post("/generar").json() for _ in range(3)] == [{"used": n, "remaining": None} for n in (1, 2, 3)]


def test_quota_dependency_without_session_is_401(session):
    app = FastAPI()

    @app.post("/generar")
    def generate(quota: GenerationQuotaDep):
        return {}

    app.dependency_overrides[get_session] = lambda: session
    # Sin override de `get_current_user`: sin token, 401 antes de tocar la base o el verificador de claves.
    from auth import get_token_verifier

    app.dependency_overrides[get_token_verifier] = lambda: None
    assert TestClient(app).post("/generar").status_code == 401
