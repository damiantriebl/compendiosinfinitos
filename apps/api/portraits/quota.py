"""Cupo mensual de retratos. Mismo criterio que `accounts/quota.py`: el contador vive en Postgres y cada cambio es
una sola sentencia.

A diferencia de aquel, estas funciones **no hacen commit**: la reserva va en la misma transacción que el reclamo de
la generación (`service.start`), para que no quede una cobrada sin la otra.
"""

import uuid
from datetime import UTC, date, datetime

from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col

from accounts.models import Plan
from accounts.quota import remaining
from settings import settings

from .models import PortraitQuota, PortraitUsage


def portrait_period(now: datetime) -> date:
    """El cupo se cuenta por mes calendario UTC: el período es su día 1."""
    return now.astimezone(UTC).date().replace(day=1)


def next_portrait_reset(now: datetime) -> datetime:
    """Cuándo se renueva el cupo: el día 1 del mes siguiente, a medianoche UTC."""
    period = portrait_period(now)
    year, month = (period.year + 1, 1) if period.month == 12 else (period.year, period.month + 1)
    return datetime(year, month, 1, tzinfo=UTC)


def monthly_limit(plan: Plan) -> int | None:
    """Retratos por mes del plan; `None` = sin tope (`root`)."""
    return None if plan == Plan.root else settings.monthly_portraits


def reserve_portrait(
    session: Session, user_id: uuid.UUID, period: date, limit: int | None, now: datetime
) -> int | None:
    """Suma un retrato si queda cupo y devuelve cuántos lleva en el mes; `None` si ya llegó al límite.

    Con `limit=None` (plan sin tope) suma siempre.
    """
    if limit is not None and limit <= 0:
        return None
    statement = (
        insert(PortraitUsage)
        .values(user_id=user_id, period=period, count=1, released=0, updated_at=now)
        .on_conflict_do_update(
            index_elements=["user_id", "period"],
            set_={"count": col(PortraitUsage.count) + 1, "updated_at": now},
            where=None if limit is None else col(PortraitUsage.count) < limit,
        )
        .returning(col(PortraitUsage.count))
    )
    return session.execute(statement).scalar_one_or_none()


def release_portrait(session: Session, user_id: uuid.UUID, period: date, max_releases: int | None) -> bool:
    """Devuelve un retrato que falló. Devuelve si lo devolvió.

    Con `max_releases`, solo si ese mes todavía no se devolvieron tantos, y la devolución cuenta para el tope. Con
    `None` (una falla del servicio, no del usuario), se devuelve siempre y no cuenta.

    Recibe el `period` de la reserva y no la fecha actual: si la generación cruzó de mes, se devuelve al mes correcto.
    """
    conditions = [col(PortraitUsage.user_id) == user_id, col(PortraitUsage.period) == period, col(PortraitUsage.count) > 0]
    values: dict = {"count": col(PortraitUsage.count) - 1}
    if max_releases is not None:
        conditions.append(col(PortraitUsage.released) < max_releases)
        values["released"] = col(PortraitUsage.released) + 1
    statement = update(PortraitUsage).where(*conditions).values(**values).returning(col(PortraitUsage.count))
    return session.execute(statement).scalar_one_or_none() is not None


def portraits_used(session: Session, user_id: uuid.UUID, period: date) -> int:
    usage = session.get(PortraitUsage, (user_id, period))
    return usage.count if usage else 0


def quota_for(session: Session, user_id: uuid.UUID, plan: Plan, now: datetime) -> PortraitQuota:
    limit = monthly_limit(plan)
    used = portraits_used(session, user_id, portrait_period(now))
    return PortraitQuota(limit=limit, used=used, remaining=remaining(limit, used), resets_at=next_portrait_reset(now))
