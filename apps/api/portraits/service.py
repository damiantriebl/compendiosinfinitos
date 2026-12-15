"""El estado de cada retrato: quién lo genera, cuándo está listo y cuándo se devuelve el cupo.

El proveedor (Gemini por defecto, MAI o `mock`) devuelve la imagen en el mismo pedido, así que la generación entera
corre dentro de `POST …/retrato` (el grafo de `graph.py`); la consulta de estado no la hace avanzar. Lo que vive en la
fila de `character_portraits` es quién la tiene tomada:

    pending ──(arranca el grafo)──▶ processing ──(imagen guardada)──▶ ready
       └──────────(falla, o el pedido murió: se libera la reserva, una sola vez)──────────▶ failed ──(reintento)──▶ pending

`prediction_id` (nombre heredado de Replicate, el primer proveedor) guarda el id de esta generación (uno nuevo por
intento): nombra el archivo y distingue un intento del siguiente. Cada cambio de estado es **una sentencia con su
condición** (`WHERE status = … AND attempt = …`), como el cupo en `accounts/quota.py`: si dos pedidos llegan a la vez,
uno la cumple y el otro no toca nada. Y cada tramo con la base termina en `commit` o `rollback` antes de llamar al
proveedor, para no dejar una transacción abierta mientras se espera.

Si la función muere a mitad de camino (timeout, despliegue), la fila queda en curso sin nadie que la termine.
`reconcile`, que corre en cada consulta de estado, la da por fallida pasado un rato y devuelve la reserva.
"""

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col

from accounts.quota import plan_of
from characters.models import Character, Locale, utc_now
from observability import ai_trace, flush_traces
from settings import settings

from .deps import model_name, reference_count
from .graph import PortraitContext, PortraitFailure, portrait_graph
from .models import CharacterPortrait, PortraitStatus
from .provider import PortraitProvider
from .quota import monthly_limit, portrait_period, release_portrait, reserve_portrait
from .storage import PortraitStorage, StorageError
from .style import CONTENT_TYPE

logger = logging.getLogger(__name__)

# Una reserva que nunca arrancó: el pedido murió entre reservar y empezar a dibujar.
ORPHAN_AFTER = timedelta(seconds=120)
# Una generación en curso que nadie termina: más que lo que puede durar el pedido que la corre.
STUCK_AFTER = timedelta(minutes=6)

IN_PROGRESS = (PortraitStatus.pending, PortraitStatus.processing)
# Fallas que puede provocar el usuario (lo que escribió en la ficha): se devuelven con tope por mes. Las demás son
# del servicio y se devuelven siempre.
USER_FAILURES = {"content_rejected", "generation_failed"}


class PortraitLimitReached(Exception):
    """La cuenta no tiene cupo de retratos este mes. No se reservó ni se reclamó nada."""


@dataclass(frozen=True)
class Sheet:
    """Lo que hace falta de la ficha, copiado: un `rollback` vence los objetos de la sesión."""

    character_id: uuid.UUID
    owner_id: uuid.UUID
    payload: dict[str, Any]
    locale: Locale


def storage_path(character_id: uuid.UUID, generation_id: str) -> str:
    """Un archivo por intento: un reintento no pisa la imagen de otro."""
    return f"portraits/{character_id}/{generation_id}.webp"


def claim(session: Session, sheet: Sheet, now: datetime) -> int | None:
    """Reclama la generación del personaje y devuelve el número de intento; `None` si ya hay una. No hace commit.

    Una sola sentencia: crea la fila, o la reabre si la anterior falló. Con una en curso o terminada no toca nada, y
    quien llama responde el estado de esa. Dos pedidos simultáneos: el segundo espera al primero y ve su fila.
    """
    fresh = {
        "status": PortraitStatus.pending.value,
        "prediction_id": None,
        "model": model_name(),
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
    references: int | None = None,
) -> None:
    """Pide el retrato y lo dibuja en este mismo pedido. Tira `PortraitLimitReached` sin cupo.

    El dueño ya está verificado por quien llama. Reclamo y reserva van en la misma transacción: si no hay cupo, el
    `rollback` deshace también el reclamo. Con una generación ya en curso o terminada, no hace nada: doble clic, otra
    pestaña o una recarga ven esa misma.
    """
    assert character.owner_id is not None  # Sin dueño no llega acá: `get_owned_or_404` responde 404.
    sheet = Sheet(character.id, character.owner_id, dict(character.payload), Locale(character.locale))
    now = utc_now()

    attempt = claim(session, sheet, now)
    if attempt is None:
        session.rollback()
        reconcile(session, sheet.character_id)
        return
    limit = monthly_limit(plan_of(session, sheet.owner_id, now))
    if reserve_portrait(session, sheet.owner_id, portrait_period(now), limit, now) is None:
        session.rollback()
        raise PortraitLimitReached
    session.commit()

    generation_id = uuid.uuid4().hex
    if not mark_processing(session, sheet.character_id, attempt, generation_id):
        return
    path = storage_path(sheet.character_id, generation_id)
    context = PortraitContext(
        session=session,
        provider=provider,
        storage=storage,
        references=reference_count() if references is None else references,
    )
    try:
        with ai_trace(
            "portrait",
            user_id=sheet.owner_id,
            character_id=sheet.character_id,
            backend=settings.portraits_backend,
            references=context.references,
        ):
            portrait_graph.invoke(
                {
                    "character_id": sheet.character_id,
                    "owner_id": sheet.owner_id,
                    "payload": sheet.payload,
                    "locale": sheet.locale,
                    "path": path,
                },
                context=context,
                # El nombre con el que aparece en LangSmith (ver `observability.py`).
                config={"run_name": "portrait"},
            )
    except PortraitFailure as failure:
        session.rollback()
        fail(session, sheet.character_id, attempt, generation_id, failure.code)
        return
    except Exception:
        # Un error inesperado no puede dejar la reserva tomada: se libera y se vuelve a tirar para el log.
        session.rollback()
        fail(session, sheet.character_id, attempt, generation_id, "generation_failed")
        raise
    finally:
        # En Vercel la función se puede congelar al responder: las trazas salen antes.
        flush_traces()
    finish(session, storage, sheet.character_id, attempt, generation_id, path)


def mark_processing(session: Session, character_id: uuid.UUID, attempt: int, generation_id: str) -> bool:
    """Anota que este intento empezó a dibujar. False si la fila ya no lo espera (el personaje se borró)."""
    statement = (
        update(CharacterPortrait)
        .where(
            col(CharacterPortrait.character_id) == character_id,
            col(CharacterPortrait.attempt) == attempt,
            col(CharacterPortrait.status) == PortraitStatus.pending.value,
        )
        .values(status=PortraitStatus.processing.value, prediction_id=generation_id, updated_at=utc_now())
        .returning(col(CharacterPortrait.character_id))
    )
    marked = session.execute(statement).scalar_one_or_none() is not None
    session.commit()
    return marked


def reconcile(session: Session, character_id: uuid.UUID) -> None:
    """Da por fallida una generación abandonada: la reserva sin arrancar o el pedido que la corría murió.

    Una generación viva no se toca: el pedido que la corre la termina. Se puede llamar desde varios pedidos a la vez.
    """
    portrait = session.get(CharacterPortrait, character_id)
    if portrait is None or portrait.status not in IN_PROGRESS:
        session.rollback()
        return
    status, attempt, generation_id = PortraitStatus(portrait.status), portrait.attempt, portrait.prediction_id
    age = utc_now() - portrait.started_at
    session.rollback()

    if status == PortraitStatus.pending and age > ORPHAN_AFTER:
        fail(session, character_id, attempt, generation_id, "start_timeout")
    elif status == PortraitStatus.processing and age > STUCK_AFTER:
        fail(session, character_id, attempt, generation_id, "provider_timeout")


def finish(
    session: Session, storage: PortraitStorage, character_id: uuid.UUID, attempt: int, generation_id: str, path: str
) -> None:
    """Marca el retrato como listo. Si la fila ya no es de este intento, la imagen recién guardada sobra."""
    now = utc_now()
    statement = (
        update(CharacterPortrait)
        .where(
            col(CharacterPortrait.character_id) == character_id,
            col(CharacterPortrait.attempt) == attempt,
            col(CharacterPortrait.status) == PortraitStatus.processing.value,
            col(CharacterPortrait.prediction_id) == generation_id,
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
    if not won:
        # El personaje se borró mientras se dibujaba, o `reconcile` dio el intento por perdido: nadie va a pedir este
        # archivo.
        discard(storage, path)


def fail(session: Session, character_id: uuid.UUID, attempt: int, generation_id: str | None, code: str) -> bool:
    """Da por fallido este intento y libera su reserva. Devuelve si lo hizo este pedido.

    La condición es la que garantiza que la reserva se libera una sola vez: solo un pedido encuentra la fila todavía
    en curso. `generation_id` y `attempt` evitan que un pedido atrasado tumbe un reintento posterior.
    """
    now = utc_now()
    statement = (
        update(CharacterPortrait)
        .where(
            col(CharacterPortrait.character_id) == character_id,
            col(CharacterPortrait.attempt) == attempt,
            col(CharacterPortrait.status).in_([status.value for status in IN_PROGRESS]),
            col(CharacterPortrait.prediction_id).is_not_distinct_from(generation_id),
        )
        .values(status=PortraitStatus.failed.value, error_code=code, completed_at=now, updated_at=now)
        .returning(col(CharacterPortrait.owner_id), col(CharacterPortrait.period))
    )
    failed = session.execute(statement).first()
    if failed is None:
        session.rollback()
        return False
    # Lo que puede provocar el usuario (un aspecto que dispara el filtro) se devuelve con tope por mes; lo que es del
    # servicio (el proveedor caído o sin respuesta, el almacenamiento), siempre.
    cap = settings.monthly_portrait_refunds if code in USER_FAILURES else None
    released = release_portrait(session, failed.owner_id, failed.period, cap)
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
