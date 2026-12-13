"""Modelos de personajes: la tabla `characters` y lo que entra y sale por la API.

El `CharacterPayload` completo vive en `payload` (JSONB). Las otras columnas se derivan de él en el servidor
(`summary.summarize`) y sirven para listar y filtrar; el cliente nunca las manda.
"""

import uuid
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pgvector.sqlalchemy import Vector
from pydantic import field_validator
from sqlalchemy import DateTime, Index, String
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlmodel import Field, SQLModel

from payloads import validation_errors

# Dimensiones del vector de cada personaje. Fijas: cambiarlas pide una migración (la columna es `vector(1536)`).
# `text-embedding-3-small` da 1536; un modelo más grande se pide con `dimensions=1536`.
EMBEDDING_DIMENSIONS = 1536


class Locale(StrEnum):
    """Idioma del texto narrativo del payload (aspecto, historia, rasgos). Los ids siempre van en inglés."""

    es = "es"
    en = "en"
    pt = "pt"


def utc_now() -> datetime:
    return datetime.now(UTC)


class Character(SQLModel, table=True):
    __tablename__ = "characters"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    # Quién lo guardó (`accounts.user_id`, el `sub` de Neon Auth). Null solo en filas de antes de las cuentas.
    owner_id: uuid.UUID | None = Field(default=None, foreign_key="accounts.user_id", ondelete="CASCADE", index=True)
    name: str
    # Id en inglés (`dwarf`) o texto libre si es homebrew.
    species: str
    # En orden: la primera es la clase inicial.
    class_ids: list[str] = Field(sa_type=ARRAY(String))
    # Nivel total (suma de las clases, acotado a 20).
    level: int
    # Texto y no ENUM de Postgres: sumar un idioma no debería pedir una migración. Lo valida la API.
    locale: Locale = Field(sa_type=String(5))
    payload: dict[str, Any] = Field(sa_type=JSONB)
    # Token del link para compartir (`/compartidos/{token}`). Null si no está compartido. Revocar lo vuelve null y
    # volver a compartir crea otro, así un link viejo no revive.
    share_token: str | None = Field(default=None, sa_type=String(32), unique=True, index=True)
    # Cuándo se publicó: aparece en las sugerencias de «personajes parecidos» de otros usuarios, que lo abren por su
    # link compartido. Null = privado. Publicar exige link (lo crea si falta); dejar de compartir despublica.
    published_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime = Field(default_factory=utc_now, index=True)
    updated_at: datetime = Field(default_factory=utc_now)

    @property
    def shared(self) -> bool:
        return self.share_token is not None

    @property
    def published(self) -> bool:
        return self.published_at is not None


class CharacterEmbedding(SQLModel, table=True):
    """El vector de un personaje para buscar parecidos (`characters/embeddings.py`). Tabla aparte para que los listados
    de `characters` no carguen 6 KB por fila.

    `content_hash` es el sha256 del texto que se embebió: si al guardar no cambió (se tocó el equipo, no la historia),
    no se vuelve a pedir. `model` permite reembeber todo si se cambia de modelo.
    """

    __tablename__ = "character_embeddings"
    __table_args__ = (
        # HNSW con distancia coseno: la que usa `GET /personajes/{id}/parecidos` (`<=>`).
        Index(
            "ix_character_embeddings_embedding_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

    character_id: uuid.UUID = Field(foreign_key="characters.id", ondelete="CASCADE", primary_key=True)
    embedding: list[float] = Field(sa_type=Vector(EMBEDDING_DIMENSIONS))
    content_hash: str = Field(sa_type=String(64))
    model: str = Field(sa_type=String(64))
    updated_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


class CharacterCreate(SQLModel):
    """Cuerpo de `POST` y `PUT /personajes`: el payload compacto y el idioma en que está escrito."""

    payload: dict[str, Any]
    locale: Locale

    @field_validator("payload")
    @classmethod
    def _matches_schema(cls, payload: dict[str, Any]) -> dict[str, Any]:
        # Valida contra el esquema completo: con `minimum`, `maximum`, `pattern` y `additionalProperties`.
        errors = validation_errors("character", payload)
        if errors:
            raise ValueError("el payload no cumple character.schema.json: " + "; ".join(errors))
        return payload


class CharacterSummary(SQLModel):
    """Un personaje en una lista: las columnas derivadas, sin el payload."""

    id: uuid.UUID
    name: str
    species: str
    class_ids: list[str]
    level: int
    locale: Locale
    # Si tiene un link para compartir activo. El token solo viaja en `CharacterRead` (que ve solo el dueño).
    shared: bool
    # Si aparece en las sugerencias de otros usuarios.
    published: bool
    created_at: datetime
    updated_at: datetime


class CharacterRead(CharacterSummary):
    """Un personaje completo. `payload` se expande en la web con `Character.fromPayload` de `@repo/rules`."""

    payload: dict[str, Any]
    share_token: str | None


class ShareLink(SQLModel):
    """Respuesta de `POST /personajes/{id}/compartir` y de `POST /personajes/{id}/publicar`. La web arma la URL
    pública con el token."""

    share_token: str
