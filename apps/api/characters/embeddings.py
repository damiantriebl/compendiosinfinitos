"""Vectores de personajes para «personajes parecidos» (pgvector, tabla `character_embeddings`).

Se embebe solo lo que hace al concepto del personaje: especie, clases y subclases, trasfondo, alineamiento, rasgos
propios, aspecto e historia. Afuera quedan el nombre (dos «Brunilda» no son parecidas por eso), los números y el
equipo: así los cambios de equipo, incluidos los que `catalog/routes.py` hace en los payloads al borrar una tarjeta, no
cambian el vector.

El vector se calcula después de guardar, en una tarea de fondo (`refresh_embedding_task`), y para lo que ya estaba
guardado con `scripts/embed_characters.py`. Si OpenAI falla, el personaje queda guardado igual, sin vector: no tiene
sugerencias hasta el próximo guardado o el próximo backfill.
"""

import logging
import uuid
from collections.abc import Callable, Sequence
from contextlib import AbstractContextManager
from typing import Annotated, Any

from fastapi import Depends
from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col, select

from db import engine
from embedder import Embedder, content_hash
from observability import ai_trace, flush_traces

from .models import Character, CharacterEmbedding, utc_now
from .summary import summarize

logger = logging.getLogger(__name__)

# La historia puede ser larga: con esto alcanza para el tono y el concepto, y el pedido queda chico.
STORY_LIMIT = 6_000


def embedding_text(payload: dict[str, Any]) -> str:
    """El texto que se embebe. Los ids (especie, clases, trasfondo) van en inglés, iguales en todos los idiomas; el
    texto libre, en el idioma del personaje (el modelo es multilingüe)."""
    classes = summarize(payload)["class_ids"]
    cls = payload.get("cls")
    subclasses = [entry["sub"] for entry in cls if entry.get("sub")] if isinstance(cls, list) else []
    if payload.get("sub"):
        subclasses.append(payload["sub"])
    traits = [trait["name"] for trait in payload.get("traits", []) if trait.get("name")]

    lines = [
        f"species: {payload.get('species', '')}",
        f"classes: {', '.join(classes)}",
    ]
    if subclasses:
        lines.append(f"subclasses: {', '.join(subclasses)}")
    for label, key in (("background", "bg"), ("alignment", "align")):
        if payload.get(key):
            lines.append(f"{label}: {payload[key]}")
    if traits:
        lines.append(f"traits: {', '.join(traits)}")
    if payload.get("look"):
        lines.append(f"appearance: {payload['look'].strip()}")
    if payload.get("story"):
        lines.append(f"story: {payload['story'].strip()[:STORY_LIMIT]}")
    return "\n".join(lines)


SessionFactory = Callable[[], AbstractContextManager[Session]]


def get_session_factory() -> SessionFactory:
    """Las tareas de fondo corren después de responder, cuando la sesión del pedido ya se cerró: abren la suya. Los
    tests lo reemplazan por la sesión del test, que se deshace al final."""
    return lambda: Session(engine)


SessionFactoryDep = Annotated[SessionFactory, Depends(get_session_factory)]


def refresh_embeddings(session: Session, embedder: Embedder, characters: Sequence[Character]) -> int:
    """Calcula el vector de los personajes que no lo tienen o cuyo texto (o modelo) cambió, en un solo pedido, y lo
    guarda. Devuelve cuántos se pidieron."""
    if not characters:
        return 0
    stored = {
        row.character_id: row
        for row in session.exec(
            select(CharacterEmbedding).where(col(CharacterEmbedding.character_id).in_([c.id for c in characters]))
        ).all()
    }
    pending: list[tuple[uuid.UUID, str, str]] = []
    for character in characters:
        text = embedding_text(character.payload)
        digest = content_hash(text)
        current = stored.get(character.id)
        if current is None or current.content_hash != digest or current.model != embedder.model:
            pending.append((character.id, text, digest))
    if not pending:
        return 0

    vectors = embedder.embed([text for _, text, _ in pending])
    now = utc_now()
    rows = [
        {"character_id": cid, "embedding": vector, "content_hash": digest, "model": embedder.model, "updated_at": now}
        for (cid, _, digest), vector in zip(pending, vectors, strict=True)
    ]
    statement = insert(CharacterEmbedding).values(rows)
    statement = statement.on_conflict_do_update(
        index_elements=[CharacterEmbedding.character_id],
        set_={key: statement.excluded[key] for key in ("embedding", "content_hash", "model", "updated_at")},
    )
    session.exec(statement)  # type: ignore[call-overload]
    session.commit()
    return len(pending)


def refresh_embedding_task(character_id: uuid.UUID, open_session: SessionFactory, embedder: Embedder | None) -> None:
    """Tarea de fondo de `POST` y `PUT /personajes`. Un error se loguea y no sube: el personaje ya está guardado."""
    if embedder is None:
        return
    try:
        with open_session() as session:
            character = session.get(Character, character_id)
            if character is not None:
                with ai_trace("embedding", user_id=character.owner_id, character_id=character_id):
                    refresh_embeddings(session, embedder, [character])
    except Exception:
        logger.exception("No se pudo calcular el vector del personaje %s", character_id)
    finally:
        flush_traces()
