"""Configuración del servicio, leída del entorno o de `apps/api/.env` (ver `.env.example`)."""

from pathlib import Path
from typing import Literal

from pydantic import SecretStr, field_validator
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

    # URL de Neon Auth del mismo branch que la base (`https://ep-….neonauth…/neondb/auth`). Sin ella, las rutas
    # que piden usuario responden 503.
    neon_auth_base_url: str | None = None

    # Planillas generadas con el LLM por usuario y por día (00:00 UTC). Se cambian sin migrar.
    free_daily_generations: int = 3
    pro_daily_generations: int = 50
    # Generaciones fallidas que se devuelven por usuario y día. Pasado el tope, una falla se cobra: un rechazo del
    # modelo lo puede provocar el usuario, y sin tope podría gastar tokens sin gastar cupo.
    daily_generation_refunds: int = 3

    # Generación con el LLM. Sin clave, `POST /personajes/generar` responde 503.
    openai_api_key: SecretStr | None = None
    llm_model: str = "gpt-6-luna"
    # No se apaga el razonamiento: con `none` aparece más seguido el mensaje extra (ver `agents/models.py`).
    llm_effort: Literal["low", "medium", "high", "xhigh", "max"] = "low"
    llm_max_tokens: int = 16_000

    @field_validator("openai_api_key", mode="before")
    @classmethod
    def _blank_key_is_missing(cls, value: object) -> object:
        # `OPENAI_API_KEY=` vacía (como en `.env.example`) es lo mismo que no tenerla.
        return value or None

    @field_validator("database_url", "database_url_unpooled")
    @classmethod
    def _use_psycopg(cls, value: str | None) -> str | None:
        return to_psycopg_url(value) if value else value

    @property
    def migration_url(self) -> str:
        return self.database_url_unpooled or self.database_url


settings = Settings()
