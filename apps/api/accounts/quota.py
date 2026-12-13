"""Plan efectivo y cupo diario de planillas generadas.

El contador vive en Postgres porque la API corre en Vercel (serverless): cada instancia tiene su propia memoria y
un contador en proceso se reinicia o se duplica. El incremento es **una sola sentencia** que solo suma si todavía hay
cupo, así dos pedidos simultáneos no pueden pasarse del límite (un `SELECT` seguido de `UPDATE` sí podría).
"""

import uuid
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col

from settings import settings

from .models import Account, GenerationUsage, Plan


def ensure_account(session: Session, user_id: uuid.UUID, now: datetime) -> Account:
    """Crea la cuenta en el primer pedido autenticado (plan `free`) y la devuelve. Hace commit."""
    statement = (
        insert(Account)
        .values(user_id=user_id, plan=Plan.free, created_at=now, updated_at=now)
        .on_conflict_do_nothing(index_elements=["user_id"])
    )
    session.execute(statement)
    session.commit()
    account = session.get(Account, user_id)
    assert account is not None  # Recién insertada o ya existía.
    return account


def effective_plan(account: Account, now: datetime) -> Plan:
    """`pro` y `root` solo mientras no vencieron. Si el pago no se renovó, la cuenta vuelve sola a `free`."""
    if account.plan in (Plan.pro, Plan.root) and (account.plan_expires_at is None or account.plan_expires_at > now):
        return Plan(account.plan)
    return Plan.free


def plan_of(session: Session, user_id: uuid.UUID, now: datetime) -> Plan:
    """El plan efectivo de un usuario; `free` si todavía no tiene cuenta. No crea la cuenta."""
    account = session.get(Account, user_id)
    return effective_plan(account, now) if account else Plan.free


def daily_limit(plan: Plan) -> int | None:
    """Planillas por día del plan; `None` = sin tope."""
    if plan == Plan.root:
        return None
    return settings.pro_daily_generations if plan == Plan.pro else settings.free_daily_generations


def remaining(limit: int | None, used: int) -> int | None:
    return None if limit is None else max(limit - used, 0)


def usage_day(now: datetime) -> date:
    """El cupo se cuenta por día UTC."""
    return now.astimezone(UTC).date()


def next_reset(now: datetime) -> datetime:
    """Cuándo se renueva el cupo: la próxima medianoche UTC."""
    return datetime.combine(usage_day(now) + timedelta(days=1), time.min, tzinfo=UTC)


def consume_generation(
    session: Session, user_id: uuid.UUID, day: date, limit: int | None, now: datetime
) -> int | None:
    """Suma una generación si queda cupo y devuelve cuántas lleva hoy; `None` si ya llegó al límite. Hace commit.

    Con `limit=None` (plan sin tope) suma siempre: el uso se sigue contando aunque no se corte.

    Hay que llamarla **antes** de llamar al modelo: el commit hace visible el consumo para los pedidos que llegan
    en paralelo. La cuenta (`ensure_account`) tiene que existir antes, por la FK.
    """
    if limit is not None and limit <= 0:
        return None
    statement = (
        insert(GenerationUsage)
        .values(user_id=user_id, day=day, count=1, updated_at=now)
        .on_conflict_do_update(
            index_elements=["user_id", "day"],
            # `generation_usage.count` es la fila que ya existe; Postgres la bloquea mientras la actualiza.
            set_={"count": col(GenerationUsage.count) + 1, "updated_at": now},
            where=None if limit is None else col(GenerationUsage.count) < limit,
        )
        .returning(col(GenerationUsage.count))
    )
    used = session.execute(statement).scalar_one_or_none()
    session.commit()
    return used


def refund_generation(session: Session, user_id: uuid.UUID, day: date, max_refunds: int) -> bool:
    """Devuelve una generación que falló, si ese día todavía no se devolvieron `max_refunds`. Hace commit.

    Devuelve si la devolvió. Es una sola sentencia, como el consumo: dos fallas simultáneas no pasan el tope. Sin
    nada consumido (`count = 0`) no devuelve ni gasta tope.

    Recibe el `day` del consumo y no la fecha actual: si la generación cruzó la medianoche, se devuelve al día
    correcto.
    """
    statement = (
        update(GenerationUsage)
        .where(
            col(GenerationUsage.user_id) == user_id,
            col(GenerationUsage.day) == day,
            col(GenerationUsage.count) > 0,
            col(GenerationUsage.refunded) < max_refunds,
        )
        .values(count=col(GenerationUsage.count) - 1, refunded=col(GenerationUsage.refunded) + 1)
        .returning(col(GenerationUsage.count))
    )
    refunded = session.execute(statement).scalar_one_or_none() is not None
    session.commit()
    return refunded


def used_on(session: Session, user_id: uuid.UUID, day: date) -> int:
    usage = session.get(GenerationUsage, (user_id, day))
    return usage.count if usage else 0
