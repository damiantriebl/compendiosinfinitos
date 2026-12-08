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


def monthly_limit() -> int:
    return settings.monthly_portraits


def reserve_portrait(session: Session, user_id: uuid.UUID, period: date, limit: int, now: datetime) -> int | None:
    """Suma un retrato si queda cupo y devuelve cuántos lleva en el mes; `None` si ya llegó al límite."""
    if limit <= 0:
        return None
    statement = (
        insert(PortraitUsage)
        .values(user_id=user_id, period=period, count=1, released=0, updated_at=now)
        .on_conflict_do_update(
            index_elements=["user_id", "period"],
            set_={"count": col(PortraitUsage.count) + 1, "updated_at": now},
            where=col(PortraitUsage.count) < limit,
        )
        .returning(col(PortraitUsage.count))
    )
    return session.execute(statement).scalar_one_or_none()


def release_portrait(session: Session, user_id: uuid.UUID, period: date, max_releases: int) -> bool:
    """Devuelve un retrato que falló, si ese mes todavía no se devolvieron `max_releases`. Devuelve si lo devolvió.

    Recibe el `period` de la reserva y no la fecha actual: si la generación cruzó de mes, se devuelve al mes correcto.
    """
    statement = (
        update(PortraitUsage)
        .where(
            col(PortraitUsage.user_id) == user_id,
            col(PortraitUsage.period) == period,
            col(PortraitUsage.count) > 0,
            col(PortraitUsage.released) < max_releases,
        )
        .values(count=col(PortraitUsage.count) - 1, released=col(PortraitUsage.released) + 1)
        .returning(col(PortraitUsage.count))
    )
    return session.execute(statement).scalar_one_or_none() is not None


def portraits_used(session: Session, user_id: uuid.UUID, period: date) -> int:
    usage = session.get(PortraitUsage, (user_id, period))
    return usage.count if usage else 0


def quota_for(session: Session, user_id: uuid.UUID, now: datetime) -> PortraitQuota:
    limit = monthly_limit()
    used = portraits_used(session, user_id, portrait_period(now))
    return PortraitQuota(limit=limit, used=used, remaining=max(limit - used, 0), resets_at=next_portrait_reset(now))
