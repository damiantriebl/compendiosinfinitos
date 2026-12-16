"""`POST /personajes/generar`: genera un personaje y gasta una planilla del cupo diario.

Responde de dos formas, según el header `Accept`:

- `application/json` (por defecto): `{ payload, catalog }` cuando termina todo.
- `text/event-stream`: eventos SSE mientras trabaja, para que la hoja se llene en vivo.
  - `stage` con `{stage: "thinking" | "writing" | "choosing"}`.
  - `partial` con `{payload}`: lo escrito hasta ahí, una instantánea entera y no un delta.
  - Al final, `done` con `{payload, catalog}` o `error` con `{code, message}`.
"""

import asyncio
import json
import logging
import time
from collections.abc import AsyncIterator

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from langsmith import traceable
from sqlmodel import Session
from starlette.concurrency import run_in_threadpool

from accounts.deps import GenerationQuota, require_generation_quota
from auth import AuthUser, CurrentUser
from catalog.lookup import CatalogOut, catalog_for
from characters.models import Locale
from db import SessionDep
from observability import ai_trace, flush_traces
from settings import settings

from .character import (
    GENERATION_TIMEOUT_SECONDS,
    CharacterGenerationError,
    CharacterRequest,
    Emit,
    generate_character,
    ignore_events,
)
from .choices import add_choices, class_levels

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/personajes", tags=["generation"])

# `no-transform` para que ningún proxy lo comprima (comprimir junta los pedazos); `X-Accel-Buffering` para nginx.
SSE_HEADERS = {"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"}
# Lo que ve el usuario si falla algo que no es del modelo: el detalle va al log, no al navegador.
UNEXPECTED_ERROR = "No se pudo generar el personaje."


@router.post("/generar", response_model=None)
async def generate_character_route(
    body: CharacterRequest, user: CurrentUser, session: SessionDep, request: Request
) -> dict | StreamingResponse:
    """`{ payload, catalog }`, o eventos SSE con `Accept: text/event-stream`.

    401 sin sesión, 429 sin cupo y 503 sin clave configurada, en los dos modos: se revisan antes de empezar a responder.
    El 502 (el modelo falla) en streaming llega como evento `error`. Si falla el segundo paso (conjuros y dotes), el
    personaje sale igual, sin ellos, y la planilla se cobra.
    """
    if settings.openai_api_key is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Falta OPENAI_API_KEY.")
    # El cupo se cobra acá y no como dependencia: FastAPI resuelve las dependencias antes de validar el body, y un
    # 422 (o el 503 de arriba) gastaría una planilla. La sesión es síncrona, por eso el threadpool.
    quota = await run_in_threadpool(require_generation_quota, user, session)
    if "text/event-stream" in request.headers.get("accept", ""):
        return StreamingResponse(
            generation_events(body, user, session, quota), media_type="text/event-stream", headers=SSE_HEADERS
        )
    try:
        return await run_generation(body, user, session, quota)
    except CharacterGenerationError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, detail={"code": "generation_failed", "message": str(error)}
        ) from error


async def run_generation(
    body: CharacterRequest,
    user: AuthUser,
    session: Session,
    quota: GenerationQuota,
    emit: Emit = ignore_events,
) -> dict:
    """Los dos pasos, con el cupo ya cobrado. Si el primero falla, devuelve la planilla (con tope) y tira el error.

    Se traza acá y no en la ruta: con SSE esto corre en una tarea aparte, después de que la ruta respondió.
    """
    try:
        with ai_trace("character_generation", user_id=user.id, locale=body.locale, plan=quota.plan):
            return await generate_steps(body, user, session, quota, emit)
    finally:
        # También si el cliente cortó: lo que el modelo alcanzó a gastar queda registrado.
        await run_in_threadpool(flush_traces)


def traced_request(inputs: dict) -> dict:
    """En la traza, solo el pedido: la sesión, el usuario y el cupo no se serializan (el usuario va en la metadata)."""
    return {"request": inputs["body"].model_dump(exclude_none=True)}


@traceable(name="character_generation", process_inputs=traced_request)
async def generate_steps(
    body: CharacterRequest, user: AuthUser, session: Session, quota: GenerationQuota, emit: Emit
) -> dict:
    """La raíz de la traza: el personaje (`character`) y los conjuros y dotes (`choices`) cuelgan de acá."""
    started = time.monotonic()
    try:
        payload = await generate_character(body, on_event=emit)
    except CharacterGenerationError as error:
        # Un rechazo o un JSON inválido. Se devuelve la planilla hasta el tope diario de devoluciones: el usuario
        # puede provocar un rechazo a propósito, y sin tope gastaría tokens sin gastar cupo.
        refunded = await run_in_threadpool(quota.refund, session)
        logger.warning("Generación fallida (devuelta: %s): %s", refunded, error, exc_info=True)
        raise
    except Exception:
        # Cualquier otra falla (clave inválida, modelo inexistente, bug): se devuelve, con el mismo tope.
        # `CancelledError` no entra acá: si el cliente corta, el modelo ya gastó y la planilla se cobra.
        await run_in_threadpool(quota.refund, session)
        raise
    catalog = CatalogOut()
    if class_levels(payload):
        # El personaje del primer paso ya está entero y validado: se muestra mientras se eligen conjuros y dotes.
        await emit("stage", {"stage": "choosing"})
        await emit("partial", {"payload": payload})
    try:
        # Los dos pasos comparten el mismo tope: la web corta a los 90 s.
        async with asyncio.timeout(GENERATION_TIMEOUT_SECONDS - (time.monotonic() - started)):
            enriched = await add_choices(payload, body, session)
        # Visto por quien genera, como `GET /personajes/{id}` lo ve su dueño: la SRD y sus tarjetas, nunca ajenas.
        catalog = await run_in_threadpool(catalog_for, session, enriched, Locale(body.locale), user.id)
        # Recién acá: sin catálogo la hoja mostraría los ids pelados.
        payload = enriched
    except Exception:
        logger.warning("Sin conjuros ni dotes: falló el segundo paso", exc_info=True)
    return {"payload": payload, "catalog": catalog.model_dump()}


def sse(kind: str, data: dict) -> str:
    """Un evento SSE. El JSON va en una sola línea: `json.dumps` escapa los saltos de línea del texto."""
    return f"event: {kind}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


async def generation_events(
    body: CharacterRequest, user: AuthUser, session: Session, quota: GenerationQuota
) -> AsyncIterator[str]:
    """`run_generation` como eventos SSE. Una cola une los avisos del generador con la respuesta.

    Si el cliente corta (cierra la pestaña), Starlette cierra este generador: se cancela la llamada al modelo para no
    seguir gastando, y la planilla no se devuelve.
    """
    queue: asyncio.Queue[str | None] = asyncio.Queue()

    async def emit(kind: str, data: dict) -> None:
        await queue.put(sse(kind, data))

    async def produce() -> None:
        try:
            await emit("done", await run_generation(body, user, session, quota, emit))
        except CharacterGenerationError as error:
            await emit("error", {"code": "generation_failed", "message": str(error)})
        except Exception:
            logger.exception("Generación fallida por un error inesperado")
            await emit("error", {"code": "generation_failed", "message": UNEXPECTED_ERROR})
        finally:
            await queue.put(None)

    task = asyncio.create_task(produce())
    try:
        while (event := await queue.get()) is not None:
            yield event
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
