"""El estado de cada retrato: quién lo genera, cuándo está listo y cuándo se devuelve el cupo.

La API corre en funciones de Vercel: nada sigue trabajando después de responder. Por eso el progreso no vive en una
tarea de fondo sino en la fila de `character_portraits`, y avanza cada vez que alguien pregunta (`reconcile`):

    pending ──(Replicate aceptó: se guarda su id)──▶ processing ──(imagen guardada)──▶ ready
       └──────────────(falla definitiva: se libera la reserva, una sola vez)──────────▶ failed ──(reintento)──▶ pending

Cada cambio de estado es **una sentencia con su condición** (`WHERE status = … AND attempt = …`), como el cupo en
`accounts/quota.py`: si dos pedidos llegan a la vez, uno la cumple y el otro no toca nada. Y cada tramo con la base
termina en `commit` o `rollback` antes de llamar a Replicate, para no dejar una transacción abierta mientras se espera.
"""

import logging
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col

from catalog.lookup import catalog_for
from characters.models import Character, Locale, utc_now
from settings import settings

from .models import CharacterPortrait, PortraitStatus
from .prompt import build_prompt, resolve_template
from .provider import PortraitProvider, Prediction, ProviderError
from .quota import monthly_limit, portrait_period, release_portrait, reserve_portrait
from .storage import PortraitStorage, StorageError
from .style import CONTENT_TYPE, MODEL
from .translation import translate_look

logger = logging.getLogger(__name__)

# Cuánto espera el pedido que inicia la generación antes de responder "sigue en curso". `flux-schnell` tarda un par
# de segundos; si tarda más, la web sigue preguntando.
WAIT_SECONDS = 12.0
POLL_SECONDS = 1.0
# Una reserva sin id de Replicate pasado este tiempo: el pedido que la inició murió antes de guardarlo.
ORPHAN_AFTER = timedelta(seconds=120)
# Un trabajo que Replicate no termina en este tiempo se da por perdido.
STUCK_AFTER = timedelta(minutes=10)
# La salida de Replicate deja de estar disponible alrededor de una hora después. Hasta entonces se reintenta bajarla.
DOWNLOAD_DEADLINE = timedelta(minutes=55)

IN_PROGRESS = (PortraitStatus.pending, PortraitStatus.processing)


class PortraitLimitReached(Exception):
    """La cuenta no tiene cupo de retratos este mes. No se reservó ni se reclamó nada."""


@dataclass(frozen=True)
class Sheet:
    """Lo que hace falta de la ficha, copiado: un `rollback` vence los objetos de la sesión."""

    character_id: uuid.UUID
    owner_id: uuid.UUID
    payload: dict[str, Any]
    locale: Locale


def storage_path(character_id: uuid.UUID, prediction_id: str) -> str:
    """La ruta sale del id del trabajo: dos pedidos que lo terminan a la vez escriben el mismo archivo, y un
    reintento escribe otro."""
    return f"portraits/{character_id}/{prediction_id}.webp"


def claim(session: Session, sheet: Sheet, now: datetime) -> int | None:
    """Reclama la generación del personaje y devuelve el número de intento; `None` si ya hay una. No hace commit.

    Una sola sentencia: crea la fila, o la reabre si la anterior falló. Con una en curso o terminada no toca nada, y
    quien llama responde el estado de esa. Dos pedidos simultáneos: el segundo espera al primero y ve su fila.
    """
    fresh = {
        "status": PortraitStatus.pending.value,
        "prediction_id": None,
        "model": MODEL,
        "period": portrait_period(now),
        "refunded": False,
        "storage_path": None,
        "content_type": None,
        "error_code": None,
        "started_at": now,
        "updated_at": now,
        "completed_at": None,
    }
    statement = (
        insert(CharacterPortrait)
        .values(character_id=sheet.character_id, owner_id=sheet.owner_id, attempt=1, **fresh)
        .on_conflict_do_update(
            index_elements=["character_id"],
            set_={**fresh, "attempt": col(CharacterPortrait.attempt) + 1},
            where=col(CharacterPortrait.status) == PortraitStatus.failed.value,
        )
        .returning(col(CharacterPortrait.attempt))
    )
    return session.execute(statement).scalar_one_or_none()


def start(
    session: Session,
    character: Character,
    provider: PortraitProvider,
    storage: PortraitStorage,
    *,
    wait: float | None = None,
) -> None:
    """Pide el retrato del personaje, o empuja el que ya está en curso. Tira `PortraitLimitReached` sin cupo.

    El dueño ya está verificado por quien llama. Reclamo y reserva van en la misma transacción: si no hay cupo, el
    `rollback` deshace también el reclamo.
    """
    assert character.owner_id is not None  # Sin dueño no llega acá: `get_owned_or_404` responde 404.
    sheet = Sheet(character.id, character.owner_id, dict(character.payload), Locale(character.locale))
    now = utc_now()

    attempt = claim(session, sheet, now)
    if attempt is None:
        # Doble clic, otra pestaña, una recarga: es la misma generación. No se cobra ni se pide otra imagen.
        session.rollback()
        reconcile(session, sheet.character_id, provider, storage)
        return
    if reserve_portrait(session, sheet.owner_id, portrait_period(now), monthly_limit(), now) is None:
        session.rollback()
        raise PortraitLimitReached
    session.commit()

    prompt = prompt_for(session, sheet)
    try:
        prediction = provider.create(prompt)
    except ProviderError:
        logger.warning("Replicate no aceptó el retrato de %s", sheet.character_id, exc_info=True)
        fail(session, sheet.character_id, attempt, None, "provider_error")
        return
    # Lo primero, guardar el id: con él, cualquier pedido posterior puede consultar este mismo trabajo.
    if not mark_processing(session, sheet.character_id, attempt, prediction.id):
        return

    deadline = time.monotonic() + (WAIT_SECONDS if wait is None else wait)
    # La respuesta de `create` solo sirve si ya terminó (el reemplazo de desarrollo); si no, se consulta el trabajo
    # al menos una vez antes de responder.
    known: Prediction | None = prediction if prediction.finished else None
    while True:
        reconcile(session, sheet.character_id, provider, storage, known=known)
        known = None
        if status_of(session, sheet.character_id) not in IN_PROGRESS or time.monotonic() >= deadline:
            return
        time.sleep(POLL_SECONDS)


def prompt_for(session: Session, sheet: Sheet) -> str:
    """El prompt de la ficha: resuelve los objetos de la Forja en inglés y traduce el aspecto si hace falta."""
    catalog = catalog_for(session, sheet.payload, Locale.en, sheet.owner_id)
    forge_names = {item_id: info.name for item_id, info in catalog.forge.items()}
    # Fin de la lectura: lo que sigue (la traducción) llama afuera.
    session.rollback()
    template = sheet.payload.get("portrait")
    if isinstance(template, str) and template.strip():
        # La descripción que escribió el agente ya está en inglés: no hace falta traducir. Las variables se resuelven
        # ahora, con la ficha guardada, así que un cambio de género, especie o clase ya está incluido.
        description = resolve_template(template, sheet.payload)
        return build_prompt(
            sheet.payload, look=None, forge_names=forge_names, free_text=sheet.locale == Locale.en, description=description
        )
    look = sheet.payload.get("look")
    look_en = translate_look(look, sheet.locale) if isinstance(look, str) and look.strip() else None
    return build_prompt(sheet.payload, look=look_en, forge_names=forge_names, free_text=sheet.locale == Locale.en)


def mark_processing(session: Session, character_id: uuid.UUID, attempt: int, prediction_id: str) -> bool:
    """Guarda el id de Replicate. Devuelve False si la fila ya no espera este intento (el personaje se borró)."""
    statement = (
        update(CharacterPortrait)
        .where(
            col(CharacterPortrait.character_id) == character_id,
            col(CharacterPortrait.attempt) == attempt,
            col(CharacterPortrait.status) == PortraitStatus.pending.value,
        )
        .values(status=PortraitStatus.processing.value, prediction_id=prediction_id, updated_at=utc_now())
        .returning(col(CharacterPortrait.character_id))
    )
    marked = session.execute(statement).scalar_one_or_none() is not None
    session.commit()
    return marked


def status_of(session: Session, character_id: uuid.UUID) -> PortraitStatus | None:
    portrait = session.get(CharacterPortrait, character_id)
    status = PortraitStatus(portrait.status) if portrait else None
    session.rollback()
    return status


def failure_code(prediction: Prediction) -> str:
    if prediction.status == "canceled":
        return "canceled"
    error = (prediction.error or "").lower()
    # El filtro de contenido de Replicate. La web lo distingue para explicar que conviene cambiar el aspecto.
    if any(word in error for word in ("nsfw", "safety", "sensitive")):
        return "content_rejected"
    return "generation_failed"


def reconcile(
    session: Session,
    character_id: uuid.UUID,
    provider: PortraitProvider,
    storage: PortraitStorage,
    *,
    known: Prediction | None = None,
) -> None:
    """Empuja una generación en curso un paso: consulta el trabajo, guarda la imagen o la da por fallida.

    Se puede llamar las veces que haga falta y desde varios pedidos a la vez: todo lo que hace se puede repetir.
    `known` es una respuesta de Replicate recién recibida, para no consultar de nuevo.
    """
    portrait = session.get(CharacterPortrait, character_id)
    if portrait is None or portrait.status not in IN_PROGRESS:
        session.rollback()
        return
    status, attempt, prediction_id = PortraitStatus(portrait.status), portrait.attempt, portrait.prediction_id
    age = utc_now() - portrait.started_at
    session.rollback()

    if status == PortraitStatus.pending or prediction_id is None:
        # Todavía no hay id. Si pasó demasiado, el pedido que lo inició murió antes de guardarlo: no hay forma de
        # recuperar ese trabajo (Replicate no acepta una clave de idempotencia), así que se libera la reserva.
        if age > ORPHAN_AFTER:
            fail(session, character_id, attempt, None, "start_timeout")
        return

    try:
        prediction = known if known is not None and known.id == prediction_id else provider.get(prediction_id)
    except ProviderError:
        logger.warning("No se pudo consultar el retrato %s", prediction_id, exc_info=True)
        if age > STUCK_AFTER:
            fail(session, character_id, attempt, prediction_id, "provider_timeout")
        return

    if prediction.status == "succeeded" and prediction.output_url:
        path = storage_path(character_id, prediction_id)
        try:
            storage.put(path, provider.download(prediction.output_url), CONTENT_TYPE)
        except (ProviderError, StorageError):
            # Se reintenta con la misma salida en la próxima consulta, mientras Replicate la conserve.
            logger.warning("No se pudo guardar el retrato %s", prediction_id, exc_info=True)
            if age > DOWNLOAD_DEADLINE:
                fail(session, character_id, attempt, prediction_id, "download_failed")
            return
        finish(session, storage, character_id, attempt, prediction_id, path)
    elif prediction.finished:
        fail(session, character_id, attempt, prediction_id, failure_code(prediction))
    elif age > STUCK_AFTER:
        fail(session, character_id, attempt, prediction_id, "provider_timeout")


def finish(
    session: Session, storage: PortraitStorage, character_id: uuid.UUID, attempt: int, prediction_id: str, path: str
) -> None:
    """Marca el retrato como listo. Si dos pedidos llegan acá a la vez, uno gana y el otro no cambia nada."""
    now = utc_now()
    statement = (
        update(CharacterPortrait)
        .where(
            col(CharacterPortrait.character_id) == character_id,
            col(CharacterPortrait.attempt) == attempt,
            col(CharacterPortrait.status) == PortraitStatus.processing.value,
            col(CharacterPortrait.prediction_id) == prediction_id,
        )
        .values(
            status=PortraitStatus.ready.value,
            storage_path=path,
            content_type=CONTENT_TYPE,
            error_code=None,
            completed_at=now,
            updated_at=now,
        )
        .returning(col(CharacterPortrait.character_id))
    )
    won = session.execute(statement).scalar_one_or_none() is not None
    session.commit()
    if won:
        return
    # Otro pedido ya lo terminó (mismo archivo: no hay nada que hacer), o la fila ya no es de este trabajo porque el
    # personaje se borró mientras se generaba. En ese caso la imagen recién guardada quedó sin dueño.
    current = session.get(CharacterPortrait, character_id)
    orphaned = current is None or current.prediction_id != prediction_id
    session.rollback()
    if orphaned:
        discard(storage, path)


def fail(session: Session, character_id: uuid.UUID, attempt: int, prediction_id: str | None, code: str) -> bool:
    """Da por fallido este intento y libera su reserva. Devuelve si lo hizo este pedido.

    La condición es la que garantiza que la reserva se libera una sola vez: solo un pedido encuentra la fila todavía
    en curso. `prediction_id` y `attempt` evitan que un pedido atrasado tumbe un reintento posterior.
    """
    now = utc_now()
    statement = (
        update(CharacterPortrait)
        .where(
            col(CharacterPortrait.character_id) == character_id,
            col(CharacterPortrait.attempt) == attempt,
            col(CharacterPortrait.status).in_([status.value for status in IN_PROGRESS]),
            col(CharacterPortrait.prediction_id).is_not_distinct_from(prediction_id),
        )
        .values(status=PortraitStatus.failed.value, error_code=code, completed_at=now, updated_at=now)
        .returning(col(CharacterPortrait.owner_id), col(CharacterPortrait.period))
    )
    failed = session.execute(statement).first()
    if failed is None:
        session.rollback()
        return False
    # Con tope por mes: una falla que el usuario puede provocar no sale gratis siempre.
    released = release_portrait(session, failed.owner_id, failed.period, settings.monthly_portrait_refunds)
    session.execute(
        update(CharacterPortrait).where(col(CharacterPortrait.character_id) == character_id).values(refunded=released)
    )
    session.commit()
    logger.info("Retrato de %s fallido (%s); reserva devuelta: %s", character_id, code, released)
    return True


def discard(storage: PortraitStorage, path: str) -> None:
    """Borra una imagen que ya no tiene fila. Si no se puede, queda el archivo suelto: no es motivo para fallar."""
    try:
        storage.delete(path)
    except StorageError:
        logger.warning("No se pudo borrar la imagen %s", path, exc_info=True)
