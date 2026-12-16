"""Retratos de personajes: pedirlo, seguir su estado y ver la imagen.

- `POST /personajes/{id}/retrato`: el dueño lo pide y se dibuja en el mismo pedido (el proveedor tarda unos
  segundos). Gasta un retrato del cupo mensual, una sola vez por personaje.
- `GET /personajes/{id}/retrato/estado`: cómo va, y el cupo. La web lo consulta si el pedido de arriba se cortó.
- `GET /personajes/{id}/retrato`: la imagen, para el dueño.
- `GET /personajes/{id}/retrato/busto`: la cabeza recortada de la lámina, para la tarjeta de la biblioteca.
- `GET /compartidos/{token}/retrato`: la imagen, para quien tiene el link. Pública como el link, y deja de responder
  cuando se deja de compartir.

Las imágenes salen siempre por acá y nunca por una URL del almacenamiento: así las ve solo quien puede ver la ficha.
"""

import math
import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, Path, Response, status
from sqlmodel import Session, select

from accounts.quota import plan_of
from auth import CurrentUser
from characters.models import Character, utc_now
from characters.routes import get_owned_or_404
from db import SessionDep
from settings import settings

from .deps import ProviderDep, StorageDep
from .image import ImageError, to_bust
from .models import CharacterPortrait, PortraitState, PortraitStatus, to_read
from .quota import next_portrait_reset, quota_for
from .service import PortraitLimitReached, reconcile, start
from .storage import PortraitStorage, StorageError
from .style import CONTENT_TYPE

router = APIRouter(prefix="/personajes", tags=["portraits"])
shared_router = APIRouter(prefix="/compartidos", tags=["portraits"])

# La URL del dueño lleva la versión (`?v=`), así que la imagen de una URL no cambia nunca.
OWNER_CACHE = "private, max-age=31536000, immutable"
# La del link compartido se revalida siempre: si se deja de compartir, deja de verse enseguida. Con el `ETag`, la
# revalidación de una imagen que no cambió es un 304 sin cuerpo.
SHARED_CACHE = "private, no-cache"


def limit_reached(now: datetime) -> HTTPException:
    # Solo se llega acá con un plan con tope, y todos los planes con tope comparten el mismo.
    limit = settings.monthly_portraits
    resets_at = next_portrait_reset(now)
    retry_after = max(math.ceil((resets_at - now).total_seconds()), 1)
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        detail={
            # `code` es lo que mira la web para elegir su mensaje traducido; `message` es para quien lea la API.
            "code": "monthly_portrait_limit_reached",
            "message": f"Llegaste al límite de {limit} retratos por mes.",
            "limit": limit,
            "resets_at": resets_at.isoformat(),
        },
        headers={"Retry-After": str(retry_after), "RateLimit-Limit": str(limit), "RateLimit-Remaining": "0"},
    )


def portrait_state(session: Session, user_id: uuid.UUID, character_id: uuid.UUID) -> PortraitState:
    portrait = session.get(CharacterPortrait, character_id)
    now = utc_now()
    quota = quota_for(session, user_id, plan_of(session, user_id, now), now)
    return PortraitState(portrait=to_read(portrait), quota=quota)


@router.post("/{character_id}/retrato", response_model=PortraitState)
def illustrate_character(
    character_id: uuid.UUID, user: CurrentUser, session: SessionDep, provider: ProviderDep, storage: StorageDep
) -> PortraitState:
    """Pide el retrato y lo dibuja antes de responder. Si ya había uno en curso, responde su estado sin esperar.

    Pedirlo dos veces no genera dos: con uno en curso o listo, responde el estado de ese. 404 si el personaje no es
    del usuario, 429 sin cupo, 503 sin proveedor o sin almacenamiento (en los tres casos, sin reservar nada).
    """
    if provider is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Falta configurar el proveedor de imágenes (GEMINI_API_KEY, o las MAI_* con PORTRAITS_BACKEND=mai).")
    if not storage.configured:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Falta configurar el almacenamiento de retratos.")
    character = get_owned_or_404(session, character_id, user)
    try:
        start(session, character, provider, storage)
    except PortraitLimitReached:
        raise limit_reached(utc_now()) from None
    return portrait_state(session, user.id, character_id)


@router.get("/{character_id}/retrato/estado", response_model=PortraitState)
def read_portrait_state(character_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> PortraitState:
    """El estado del retrato y el cupo del mes. Si hay una generación abandonada (el pedido que la corría murió), la
    da por fallida y devuelve la reserva."""
    get_owned_or_404(session, character_id, user)
    reconcile(session, character_id)
    return portrait_state(session, user.id, character_id)


def image_response(
    session: Session,
    storage: PortraitStorage,
    character_id: uuid.UUID,
    cache_control: str,
    if_none_match: str | None,
    *,
    bust: bool = False,
) -> Response:
    """La imagen guardada, o su busto (`bust`). 404 si no hay retrato listo."""
    portrait = session.get(CharacterPortrait, character_id)
    if portrait is None or portrait.status != PortraitStatus.ready or portrait.storage_path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="El personaje no tiene retrato.")
    path, content_type = portrait.storage_path, portrait.content_type or "image/webp"
    headers = {
        "Cache-Control": cache_control,
        "ETag": f'"{portrait.attempt}-{portrait.prediction_id}{"-bust" if bust else ""}"',
        "X-Content-Type-Options": "nosniff",
    }
    # Fin de la lectura: bajar la imagen del almacenamiento no tiene que retener una transacción.
    session.rollback()
    if if_none_match is not None and if_none_match == headers["ETag"]:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    try:
        body = storage.get(path)
    except StorageError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, detail="No se pudo leer el retrato.") from error
    if body is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="El personaje no tiene retrato.")
    if bust:
        # Se recorta en cada pedido (son milisegundos) y no se guarda: la URL lleva la versión, así que cada navegador
        # lo pide una sola vez.
        try:
            body, content_type = to_bust(body), CONTENT_TYPE
        except ImageError as error:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, detail="No se pudo leer el retrato.") from error
    return Response(content=body, media_type=content_type, headers=headers)


@router.get("/{character_id}/retrato", response_class=Response)
def read_portrait(
    character_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    storage: StorageDep,
    if_none_match: Annotated[str | None, Header()] = None,
) -> Response:
    get_owned_or_404(session, character_id, user)
    return image_response(session, storage, character_id, OWNER_CACHE, if_none_match)


@router.get("/{character_id}/retrato/busto", response_class=Response)
def read_portrait_bust(
    character_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    storage: StorageDep,
    if_none_match: Annotated[str | None, Header()] = None,
) -> Response:
    """La cabeza del retrato en un cuadrado chico: la miniatura de la tarjeta en la biblioteca."""
    get_owned_or_404(session, character_id, user)
    return image_response(session, storage, character_id, OWNER_CACHE, if_none_match, bust=True)


@shared_router.get("/{token}/retrato", response_class=Response)
def read_shared_portrait(
    token: Annotated[str, Path(min_length=8, max_length=32)],
    session: SessionDep,
    storage: StorageDep,
    if_none_match: Annotated[str | None, Header()] = None,
) -> Response:
    """Sin sesión: el token es la llave, como en `GET /compartidos/{token}`. Solo ve la imagen; no puede generarla."""
    character_id = session.exec(select(Character.id).where(Character.share_token == token)).first()
    if character_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="El link no existe o se dejó de compartir.")
    return image_response(session, storage, character_id, SHARED_CACHE, if_none_match)
