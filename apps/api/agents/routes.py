"""`POST /personajes/generar`: genera un personaje y gasta una planilla del cupo diario."""

import asyncio
import logging
import time

from fastapi import APIRouter, HTTPException, status
from starlette.concurrency import run_in_threadpool

from accounts.deps import require_generation_quota
from auth import CurrentUser
from catalog.lookup import CatalogOut, catalog_for
from characters.models import Locale
from db import SessionDep
from settings import settings

from .character import GENERATION_TIMEOUT_SECONDS, CharacterGenerationError, CharacterRequest, generate_character
from .choices import add_choices

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/personajes", tags=["generation"])


@router.post("/generar")
async def generate_character_route(body: CharacterRequest, user: CurrentUser, session: SessionDep) -> dict:
    """`{ payload, catalog }`. 401 sin sesión, 429 sin cupo, 502 si el modelo falla, 503 sin clave configurada.

    Si falla el segundo paso (conjuros y dotes), el personaje sale igual, sin ellos, y la planilla se cobra.
    """
    if settings.openai_api_key is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Falta OPENAI_API_KEY.")
    # El cupo se cobra acá y no como dependencia: FastAPI resuelve las dependencias antes de validar el body, y un
    # 422 (o el 503 de arriba) gastaría una planilla. La sesión es síncrona, por eso el threadpool.
    quota = await run_in_threadpool(require_generation_quota, user, session)
    started = time.monotonic()
    try:
        payload = await generate_character(body)
    except CharacterGenerationError as error:
        # Un rechazo o un JSON inválido. Se devuelve la planilla hasta el tope diario de devoluciones: el usuario
        # puede provocar un rechazo a propósito, y sin tope gastaría tokens sin gastar cupo.
        refunded = await run_in_threadpool(quota.refund, session)
        logger.warning("Generación fallida (devuelta: %s): %s", refunded, error, exc_info=True)
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, detail={"code": "generation_failed", "message": str(error)}
        ) from error
    except Exception:
        # Cualquier otra falla (clave inválida, modelo inexistente, bug): se devuelve, con el mismo tope.
        await run_in_threadpool(quota.refund, session)
        raise
    catalog = CatalogOut()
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
