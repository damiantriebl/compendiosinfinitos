"""`POST /personajes/generar`: cuándo gasta cupo y cuándo no. El modelo está reemplazado."""

import asyncio

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

import agents.routes
from accounts.quota import usage_day, used_on
from agents.character import CharacterGenerationError
from agents.choices import load_candidates
from catalog.seed import seed_catalog
from characters.models import utc_now
from settings import settings

URL = "/personajes/generar"
BODY = {"locale": "es"}


@pytest.fixture(autouse=True)
def api_key(monkeypatch):
    monkeypatch.setattr(settings, "openai_api_key", SecretStr("test"))
    monkeypatch.setattr(settings, "free_daily_generations", 3)


def fake_generator(monkeypatch, outcome):
    async def generate(request):
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(agents.routes, "generate_character", generate)


def fake_choices(monkeypatch, outcome=None):
    """`None` devuelve el payload tal cual; una excepción se tira; un dict se suma al payload."""

    async def add(payload, request, session):
        if isinstance(outcome, Exception):
            raise outcome
        return payload | (outcome or {})

    monkeypatch.setattr(agents.routes, "add_choices", add)


@pytest.fixture(autouse=True)
def no_choices(monkeypatch):
    # Sin esto, un guerrero de prueba llegaría al modelo real.
    fake_choices(monkeypatch)


def used(session, current_user) -> int:
    return used_on(session, current_user["user"].id, usage_day(utc_now()))


def test_success_spends_one(client, session, current_user, monkeypatch, valid_payload):
    fake_generator(monkeypatch, valid_payload)
    response = client.post(URL, json=BODY)
    assert response.status_code == 200
    assert response.json() == {"payload": valid_payload, "catalog": {"spells": {}, "feats": {}}}
    assert used(session, current_user) == 1


def test_limit_answers_429(client, monkeypatch, valid_payload):
    fake_generator(monkeypatch, valid_payload)
    statuses = [client.post(URL, json=BODY).status_code for _ in range(4)]
    assert statuses == [200, 200, 200, 429]


def test_invalid_body_does_not_consume_quota(client, session, current_user):
    assert client.post(URL, json={"locale": "fr"}).status_code == 422
    assert used(session, current_user) == 0


def test_missing_key_does_not_consume_quota(client, session, current_user, monkeypatch):
    monkeypatch.setattr(settings, "openai_api_key", None)
    assert client.post(URL, json=BODY).status_code == 503
    assert used(session, current_user) == 0


def test_failed_generation_is_refunded(client, session, current_user, monkeypatch):
    fake_generator(monkeypatch, CharacterGenerationError("rechazo"))
    response = client.post(URL, json=BODY)
    assert response.status_code == 502
    assert response.json()["detail"]["code"] == "generation_failed"
    assert used(session, current_user) == 0


def test_refunds_are_capped_per_day(client, session, current_user, monkeypatch):
    monkeypatch.setattr(settings, "daily_generation_refunds", 1)
    fake_generator(monkeypatch, CharacterGenerationError("rechazo"))
    assert [client.post(URL, json=BODY).status_code for _ in range(2)] == [502, 502]
    # La primera falla se devolvió; la segunda pasó el tope y se cobra.
    assert used(session, current_user) == 1


def test_unexpected_error_is_refunded(client, session, current_user, monkeypatch):
    fake_generator(monkeypatch, RuntimeError("boom"))
    with pytest.raises(RuntimeError):
        client.post(URL, json=BODY)
    assert used(session, current_user) == 0


def test_chosen_ids_come_with_their_names(client, session, monkeypatch, valid_payload):
    seed_catalog(session)
    fake_generator(monkeypatch, valid_payload)
    fake_choices(monkeypatch, {"spells": [1], "feats": [1]})
    body = client.post(URL, json=BODY).json()
    assert body["payload"]["spells"] == [1]
    assert body["catalog"]["spells"]["1"]["name"]
    assert body["catalog"]["feats"]["1"]["name"] == "Alerta"


def test_candidates_leave_out_user_cards(client, session):
    """El modelo nunca elige tarjetas de usuarios (`docs/specs/user-cards.md`), aunque sean de la lista de la clase."""
    seed_catalog(session)
    spell_card = client.post(
        "/conjuros",
        json={
            "name": "Bola helada", "level": 1, "school": "evocation", "casting_time": "1 acción", "range": "45 m",
            "duration": "Instantánea", "description": "Escarcha.", "classes": ["wizard"], "locale": "es",
        },
    )
    feat_card = client.post(
        "/dotes", json={"name": "Cazador de dragones", "category": "general", "description": "x", "locale": "es"}
    )
    assert spell_card.status_code == feat_card.status_code == 201
    spells, feats = load_candidates(session, ["wizard"])
    assert spells["wizard"], "el seed tiene conjuros de mago"
    assert spell_card.json()["id"] not in {spell.id for spell in spells["wizard"]}
    assert feat_card.json()["id"] not in {feat.id for feat in feats}
    assert all(row.owner_id is None for row in [*spells["wizard"], *feats])


def test_failed_choices_keep_the_character(client, session, current_user, monkeypatch, valid_payload, caplog):
    fake_generator(monkeypatch, valid_payload)
    fake_choices(monkeypatch, RuntimeError("boom"))
    response = client.post(URL, json=BODY)
    assert response.status_code == 200
    assert response.json()["payload"] == valid_payload
    assert used(session, current_user) == 1
    assert "segundo paso" in caplog.text


def test_slow_choices_are_cut(client, session, current_user, monkeypatch, valid_payload):
    async def slow(payload, request, session):
        await asyncio.sleep(5)

    fake_generator(monkeypatch, valid_payload)
    monkeypatch.setattr(agents.routes, "add_choices", slow)
    monkeypatch.setattr(agents.routes, "GENERATION_TIMEOUT_SECONDS", 0.05)
    response = client.post(URL, json=BODY)
    assert response.status_code == 200
    assert response.json()["payload"] == valid_payload
    assert used(session, current_user) == 1


def test_requires_session():
    from app import app

    with TestClient(app) as anonymous:
        assert anonymous.post(URL, json=BODY).status_code in (401, 503)
