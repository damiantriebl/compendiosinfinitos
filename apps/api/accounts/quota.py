"""Plan efectivo y cupo diario de planillas generadas.

El contador vive en Postgres porque la API corre en Vercel (serverless): cada instancia tiene su propia memoria y
un contador en proceso se reinicia o se duplica. El incremento es **una sola sentencia** que solo suma si todavía hay
cupo, así dos pedidos simultáneos no pueden pasarse del límite (un `SELECT` seguido de `UPDATE` sí podría).
"""

import uuid
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import func, update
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
    """`pro` solo mientras no venció. Si el pago no se renovó, la cuenta vuelve sola a `free`."""
    if account.plan == Plan.pro and (account.plan_expires_at is None or account.plan_expires_at > now):
        return Plan.pro
    return Plan.free


def daily_limit(plan: Plan) -> int:
    return settings.pro_daily_generations if plan == Plan.pro else settings.free_daily_generations


def usage_day(now: datetime) -> date:
    """El cupo se cuenta por día UTC."""
    return now.astimezone(UTC).date()


def next_reset(now: datetime) -> datetime:
    """Cuándo se renueva el cupo: la próxima medianoche UTC."""
    return datetime.combine(usage_day(now) + timedelta(days=1), time.min, tzinfo=UTC)


def consume_generation(session: Session, user_id: uuid.UUID, day: date, limit: int, now: datetime) -> int | None:
    """Suma una generación si queda cupo y devuelve cuántas lleva hoy; `None` si ya llegó al límite. Hace commit.

    Hay que llamarla **antes** de llamar al modelo: el commit hace visible el consumo para los pedidos que llegan
    en paralelo. La cuenta (`ensure_account`) tiene que existir antes, por la FK.
    """
    if limit <= 0:
        return None
    statement = (
        insert(GenerationUsage)
        .values(user_id=user_id, day=day, count=1, updated_at=now)
        .on_conflict_do_update(
            index_elements=["user_id", "day"],
            # `generation_usage.count` es la fila que ya existe; Postgres la bloquea mientras la actualiza.
            set_={"count": col(GenerationUsage.count) + 1, "updated_at": now},
            where=col(GenerationUsage.count) < limit,
        )
        .returning(col(GenerationUsage.count))
    )
    used = session.execute(statement).scalar_one_or_none()
    session.commit()
    return used


def refund_generation(session: Session, user_id: uuid.UUID, day: date) -> None:
    """Devuelve una generación que falló por un error nuestro o del modelo. Hace commit.

    Recibe el `day` del consumo y no la fecha actual: si la generación cruzó la medianoche, se devuelve al día
    correcto.
    """
    statement = (
        update(GenerationUsage)
        .where(col(GenerationUsage.user_id) == user_id, col(GenerationUsage.day) == day)
        .values(count=func.greatest(col(GenerationUsage.count) - 1, 0))
    )
    session.execute(statement)
    session.commit()


def used_on(session: Session, user_id: uuid.UUID, day: date) -> int:
    usage = session.get(GenerationUsage, (user_id, day))
    return usage.count if usage else 0
