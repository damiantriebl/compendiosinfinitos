"""Configuración del servicio, leída del entorno o de `apps/api/.env` (ver `.env.example`)."""

from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

API_DIR = Path(__file__).resolve().parent


def to_psycopg_url(url: str) -> str:
    """Neon entrega `postgresql://…`; SQLAlchemy necesita el driver explícito para usar psycopg 3."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=API_DIR / ".env", extra="ignore")

    # Con pooler (PgBouncer de Neon): muchas conexiones cortas desde la app.
    database_url: str
    # Directa: Alembic necesita una sesión estable, sin pasar por PgBouncer.
    database_url_unpooled: str | None = None

    @field_validator("database_url", "database_url_unpooled")
    @classmethod
    def _use_psycopg(cls, value: str | None) -> str | None:
        return to_psycopg_url(value) if value else value

    @property
    def migration_url(self) -> str:
        return self.database_url_unpooled or self.database_url


settings = Settings()
