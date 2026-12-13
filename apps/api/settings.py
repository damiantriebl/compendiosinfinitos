"""Configuración del servicio, leída del entorno o de `apps/api/.env` (ver `.env.example`)."""

from pathlib import Path
from typing import Literal, Self

from langsmith import agent_address
from langsmith.address import AgentAddress
from langsmith.utils import LangSmithUserError
from pydantic import Field, SecretStr, field_validator, model_validator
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
    # Vectores para «personajes parecidos» (`characters/embeddings.py`), con la misma clave de OpenAI. Siempre de
    # 1536 dimensiones (`EMBEDDING_DIMENSIONS`): cambiar de modelo no pide migración, pero sí reembeber todo
    # (`scripts/embed_characters.py`). Sin clave, guardar no calcula el vector y no hay sugerencias.
    embedding_model: str = "text-embedding-3-small"

    # Trazas de IA en LangSmith (`observability.py`): qué se le pide a cada modelo, qué responde, tokens y costo, por
    # usuario. Se activa solo con las dos primeras. Los nombres son los de LangSmith, pero se leen acá:
    # `pydantic-settings` no exporta el `.env` a os.environ, así que el SDK no los vería solo.
    langsmith_tracing: bool = False
    langsmith_api_key: SecretStr | None = None
    # Destino de las trazas: el agente `compendiosinfinitos` de LangSmith, en el entorno de este runtime (`local` en la
    # máquina de desarrollo; `development`, `staging` o `production` en los desplegados). Van los dos o ninguno.
    langsmith_agent_id: str | None = None
    langsmith_agent_environment: Literal["local", "development", "staging", "production"] | None = None
    # Respaldo sin agente: un proyecto por entorno (`compendios-dev`, `-preview`, `-prod`). Con agente no se usa.
    langsmith_project: str = "compendios-dev"
    # La URL de la API de LangSmith de la región de la organización (`https://api.smith.langchain.com` en EE. UU.,
    # `https://eu.api.smith.langchain.com` en la UE). Sin valor, la de EE. UU.
    langsmith_endpoint: str | None = None

    # Retratos de personajes. `gemini` (el de uso) es Nano Banana en la Gemini API, en 1K.
    # `mai` es MAI-Image-2.7-Flash en Microsoft Foundry. `mock` no llama a nadie: devuelve una imagen fija, para
    # desarrollo y Playwright, sin gastar saldo. Sin las claves del backend elegido, `POST /personajes/{id}/retrato`
    # responde 503.
    portraits_backend: Literal["gemini", "mai", "mock"] = "gemini"
    # Una clave de Google AI Studio con facturación: la API de imágenes no tiene capa gratuita.
    gemini_api_key: SecretStr | None = None
    # `gemini-3.1-flash-lite-image` solo hace 1K y razona menos (más barato); `gemini-nano-banana-3` cuesta lo mismo por
    # imagen en 1K pero cobra más caro el razonamiento.
    gemini_image_model: str = "gemini-3.1-flash-lite-image"
    # MAI: el endpoint del recurso, como lo muestra el portal en «Keys and Endpoint».
    # `https://<recurso>.services.ai.azure.com`.
    mai_endpoint: str | None = None
    mai_api_key: SecretStr | None = None
    # El nombre que se le puso al deployment del modelo (no el id del modelo).
    mai_deployment: str | None = None
    # Mandar las láminas de `portraits/assets/references/` como referencia de estilo, además del texto. MAI recibe
    # hasta cinco (endpoint de edición); Gemini, `gemini_references`.
    portrait_references: bool = True
    # Cuántas láminas recibe Gemini, empezando por `LEAD_REFERENCE`. Cada una se cobra como tokens de entrada en cada
    # retrato, y el modelo lite no está pensado para varias: una alcanza para fijar el estilo. 0 = solo texto.
    gemini_references: int = Field(default=1, ge=0, le=5)
    # Retratos por cuenta y por mes calendario (UTC). Es aparte del cupo diario de planillas.
    monthly_portraits: int = 100
    # Retratos fallidos que se devuelven por cuenta y mes. Pasado el tope, una falla se cobra: un aspecto que
    # dispare el filtro de contenido lo puede escribir el usuario a propósito.
    monthly_portrait_refunds: int = 10
    # Dónde se guardan las imágenes. Con esta carpeta (relativa a `apps/api`), en disco: solo para desarrollo y
    # tests, porque en Vercel el disco no persiste. Sin ella, en Vercel Blob (store privado).
    portrait_storage_dir: Path | None = None
    # Vercel Blob fuera de Vercel. En Vercel no hace falta: el SDK usa OIDC con `BLOB_STORE_ID`.
    blob_read_write_token: SecretStr | None = None

    @field_validator(
        "openai_api_key",
        "langsmith_api_key",
        "langsmith_endpoint",
        "langsmith_agent_id",
        "langsmith_agent_environment",
        "gemini_api_key",
        "mai_endpoint",
        "mai_api_key",
        "mai_deployment",
        "blob_read_write_token",
        "portrait_storage_dir",
        mode="before",
    )
    @classmethod
    def _blank_key_is_missing(cls, value: object) -> object:
        # `OPENAI_API_KEY=` vacía (como en `.env.example`) es lo mismo que no tenerla.
        return value or None

    @field_validator("database_url", "database_url_unpooled")
    @classmethod
    def _use_psycopg(cls, value: str | None) -> str | None:
        return to_psycopg_url(value) if value else value

    @model_validator(mode="after")
    def _agent_needs_both(self) -> Self:
        # Con medio par, el SDK no tira error: deja las corridas sin trazar y solo lo avisa en el log.
        if (self.langsmith_agent_id is None) != (self.langsmith_agent_environment is None):
            raise ValueError("LANGSMITH_AGENT_ID y LANGSMITH_AGENT_ENVIRONMENT van juntas: falta una de las dos.")
        if self.langsmith_agent_id is not None:
            try:
                agent_address(self.langsmith_agent_id, self.langsmith_agent_environment)  # valida el formato del id
            except LangSmithUserError as error:
                raise ValueError(str(error)) from error
        return self

    @property
    def langsmith_address(self) -> AgentAddress | None:
        """El agente y entorno de LangSmith adonde van las trazas, o `None` para usar `langsmith_project`."""
        if self.langsmith_agent_id is None or self.langsmith_agent_environment is None:
            return None
        return agent_address(self.langsmith_agent_id, self.langsmith_agent_environment)

    @property
    def migration_url(self) -> str:
        return self.database_url_unpooled or self.database_url

    @property
    def tracing_enabled(self) -> bool:
        return self.langsmith_tracing and self.langsmith_api_key is not None


settings = Settings()
