"""Cuentas y uso diario.

Los usuarios viven en Neon Auth (esquema `neon_auth`, que maneja Neon). Acá solo guardamos lo nuestro: el plan y
cuántas planillas generó cada uno por día. `accounts.user_id` es el `sub` del JWT y no tiene FK a `neon_auth`:
ese esquema no es nuestro y Alembic no lo administra.
"""

import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import SmallInteger, String, text
from sqlmodel import Field, SQLModel

from characters.models import utc_now


class Plan(StrEnum):
    free = "free"
    pro = "pro"
    # Sin tope de planillas ni de retratos. Solo se asigna a mano en la base (cuentas del equipo).
    root = "root"


class Account(SQLModel, table=True):
    __tablename__ = "accounts"

    user_id: uuid.UUID = Field(primary_key=True)
    # Texto y no ENUM de Postgres: sumar un plan no debería pedir una migración.
    plan: Plan = Field(default=Plan.free, sa_type=String(10))
    # Hasta cuándo vale `pro`. Lo actualizan los webhooks de pago; null = sin vencimiento (asignado a mano).
    plan_expires_at: datetime | None = None
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class GenerationUsage(SQLModel, table=True):
    """Una fila por usuario y día UTC. `count` sube con un `INSERT … ON CONFLICT` atómico (ver `quota.py`).

    `refunded` cuenta las generaciones fallidas que se devolvieron ese día: tiene tope (`daily_generation_refunds`),
    porque una falla del modelo (un rechazo) la puede provocar el usuario a propósito.
    """

    __tablename__ = "generation_usage"

    user_id: uuid.UUID = Field(primary_key=True, foreign_key="accounts.user_id", ondelete="CASCADE")
    day: date = Field(primary_key=True)
    count: int = 0
    refunded: int = Field(default=0, sa_type=SmallInteger, sa_column_kwargs={"server_default": text("0")})
    updated_at: datetime = Field(default_factory=utc_now)


class AccountRead(SQLModel):
    """`GET /cuenta`: el plan y el cupo de hoy, para que la web muestre "te quedan 2 de 3".

    Los límites y lo que queda son `None` cuando el plan no tiene tope (`root`).
    """

    user_id: uuid.UUID
    email: str | None
    plan: Plan
    plan_expires_at: datetime | None
    daily_limit: int | None
    used_today: int
    remaining_today: int | None
    resets_at: datetime
    # Retratos: cupo aparte, por mes calendario UTC (`portraits/quota.py`).
    monthly_portrait_limit: int | None
    portraits_used: int
    portraits_remaining: int | None
    portraits_reset_at: datetime
