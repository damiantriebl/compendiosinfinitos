"""Trazas de IA en LangSmith: qué se le pide a cada modelo, qué responde, cuántos tokens gasta y para quién.

Cada operación con IA corre dentro de `ai_trace(operation, user_id=...)`. Lo que pase adentro hereda el cliente, el
destino y la metadata: las corridas de LangChain y LangGraph (agentes, grafos, `ChatOpenAI`) y las funciones con
`@traceable` (imágenes y embeddings). Fuera de un `ai_trace`, o sin `LANGSMITH_TRACING` y `LANGSMITH_API_KEY`, no se
manda nada.

- El destino es el agente de LangSmith (`LANGSMITH_AGENT_ID` + `LANGSMITH_AGENT_ENVIRONMENT`) o, sin agente, el
  proyecto `LANGSMITH_PROJECT`. Nunca los dos: el SDK rechaza un contexto que nombre ambos.
- El cliente se arma con `settings` y no con el entorno: `pydantic-settings` no exporta el `.env` a os.environ.
- Antes de subir, `strip_binary` cambia los `bytes` (la imagen del retrato, las láminas de referencia) por su tamaño.
  Si no, cada traza subiría megas de base64.
- Las trazas salen desde un hilo aparte. En Vercel la función se puede congelar apenas responde: por eso, al terminar
  cada operación, `flush_traces()` espera a que salgan.
"""

import logging
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from functools import cache
from typing import Any

from langsmith import Client, tracing_context

from settings import settings

logger = logging.getLogger(__name__)


def describe_bytes(body: bytes) -> str:
    size = len(body)
    if size >= 1024 * 1024:
        return f"<bytes: {size / (1024 * 1024):.1f} MB>"
    if size >= 1024:
        return f"<bytes: {size / 1024:.1f} KB>"
    return f"<bytes: {size} B>"


def strip_binary(value: Any) -> Any:
    """Una copia de `value` con cada `bytes` (en dicts, listas y tuplas anidados) reemplazado por su tamaño."""
    if isinstance(value, (bytes, bytearray, memoryview)):
        return describe_bytes(bytes(value))
    if isinstance(value, dict):
        return {key: strip_binary(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [strip_binary(item) for item in value]
    return value


@cache
def langsmith_client() -> Client:
    """Uno por proceso: junta las trazas en lotes y las manda desde su hilo."""
    assert settings.langsmith_api_key is not None
    return Client(
        api_key=settings.langsmith_api_key.get_secret_value(),
        api_url=settings.langsmith_endpoint,
        hide_inputs=strip_binary,
        hide_outputs=strip_binary,
    )


@contextmanager
def ai_trace(operation: str, *, user_id: uuid.UUID | str | None, **metadata: Any) -> Iterator[None]:
    """Traza lo que corra adentro, con `operation` como etiqueta y la metadata para filtrar en LangSmith
    (`user_id`, `operation` y lo que se pase). Con la traza apagada, no hace nada."""
    if not settings.tracing_enabled:
        yield
        return
    address = settings.langsmith_address
    destination: dict[str, Any] = {"address": address} if address else {"project_name": settings.langsmith_project}
    with tracing_context(
        enabled=True,
        client=langsmith_client(),
        **destination,
        tags=[operation],
        metadata={
            "operation": operation,
            "user_id": str(user_id) if user_id is not None else None,
            **{key: str(value) for key, value in metadata.items() if value is not None},
        },
    ):
        yield


def flush_traces() -> None:
    """Espera a que salgan las trazas pendientes. Bloquea: desde código async, con `run_in_threadpool`. Un error de
    LangSmith no tiene que tirar el pedido que se está trazando."""
    if not settings.tracing_enabled:
        return
    try:
        langsmith_client().flush()
    except Exception:
        logger.warning("No se pudieron mandar las trazas a LangSmith", exc_info=True)
