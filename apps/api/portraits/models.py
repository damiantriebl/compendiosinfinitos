"""Tablas de los retratos y lo que sale por la API.

`character_portraits` tiene una fila por personaje: es a la vez el estado de la generación y el candado que impide
generar dos veces. `portrait_usage` cuenta los retratos de cada cuenta por mes.
"""

import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import String
from sqlmodel import Field, SQLModel

from characters.models import utc_now


class PortraitStatus(StrEnum):
    # Reservado: todavía no hay id de Replicate.
    pending = "pending"
    # Replicate aceptó el trabajo: `prediction_id` está guardado y se puede consultar.
    processing = "processing"
    # La imagen está en el almacenamiento (`storage_path`).
    ready = "ready"
    # Falló del todo y se liberó la reserva. Se puede volver a pedir.
    failed = "failed"


class CharacterPortrait(SQLModel, table=True):
    __tablename__ = "character_portraits"

    # Clave primaria y no una columna más: un personaje tiene una sola generación, y el `INSERT … ON CONFLICT` sobre
    # ella es lo que hace que dos pedidos simultáneos compartan la misma.
    character_id: uuid.UUID = Field(primary_key=True, foreign_key="characters.id", ondelete="CASCADE")
    owner_id: uuid.UUID = Field(foreign_key="accounts.user_id", ondelete="CASCADE", index=True)
    # Texto y no ENUM de Postgres, como `accounts.plan`: sumar un estado no debería pedir una migración.
    status: PortraitStatus = Field(sa_type=String(12))
    # Sube en cada reintento. Los cambios de estado la comparan: un pedido viejo no pisa un intento nuevo.
    attempt: int = 1
    prediction_id: str | None = Field(default=None, sa_type=String(64))
    model: str
    # Mes al que se cobró la reserva: si falla después de cambiar de mes, se devuelve al mes correcto.
    period: date
    # Si la reserva de este intento se devolvió al cupo.
    refunded: bool = False
    storage_path: str | None = None
    content_type: str | None = None
    error_code: str | None = Field(default=None, sa_type=String(40))
    started_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    completed_at: datetime | None = None


class PortraitUsage(SQLModel, table=True):
    """Una fila por cuenta y mes UTC (`period` es el día 1). `count` sube con un `INSERT … ON CONFLICT` atómico.

    `released` cuenta las reservas devueltas ese mes: tiene tope (`monthly_portrait_refunds`).
    """

    __tablename__ = "portrait_usage"

    user_id: uuid.UUID = Field(primary_key=True, foreign_key="accounts.user_id", ondelete="CASCADE")
    period: date = Field(primary_key=True)
    count: int = 0
    released: int = 0
    updated_at: datetime = Field(default_factory=utc_now)


class PortraitRead(SQLModel):
    """El retrato de un personaje, sin la imagen: la web la pide aparte, por las rutas que la sirven."""

    status: PortraitStatus
    # Cambia con cada intento: la web la usa en la URL de la imagen para no mostrar una versión cacheada.
    version: int
    error_code: str | None = None


class PortraitQuota(SQLModel):
    """Cupo mensual de retratos, para mostrar "te quedan 97 de 100" antes del clic."""

    limit: int
    used: int
    remaining: int
    resets_at: datetime


class PortraitState(SQLModel):
    """Respuesta de pedir un retrato o consultar su estado. `portrait` es null si nunca se pidió."""

    portrait: PortraitRead | None
    quota: PortraitQuota


def to_read(portrait: CharacterPortrait | None) -> PortraitRead | None:
    if portrait is None:
        return None
    return PortraitRead(status=portrait.status, version=portrait.attempt, error_code=portrait.error_code)
