"""«Personajes parecidos»: los más cercanos por vector (`character_embeddings`) entre los míos y los publicados.

Vive aparte de `models.py` porque usa `PortraitRead`, y `portraits.models` ya importa de `characters.models`.
"""

import uuid

from sqlalchemy import and_, or_, text
from sqlmodel import Session, SQLModel, col, select

from portraits.models import CharacterPortrait, PortraitRead, PortraitStatus, to_read

from .models import Character, CharacterEmbedding, Locale


class SimilarCharacter(SQLModel):
    """Un personaje parecido (`GET /personajes/{id}/parecidos`).

    Si es mío (`mine`), trae `id` y se abre en `/personajes/{id}`. Si es de otro usuario (publicado), no trae `id` ni
    dueño: solo `share_token`, y se abre en `/compartidos/{token}`. `similarity` es 1 − distancia coseno: 1 es igual,
    0 no tiene nada que ver. `portrait` solo viaja si el retrato está listo.
    """

    id: uuid.UUID | None
    share_token: str | None
    mine: bool
    name: str
    species: str
    class_ids: list[str]
    level: int
    locale: Locale
    similarity: float
    portrait: PortraitRead | None = None


def similar_characters(
    session: Session, character_id: uuid.UUID, user_id: uuid.UUID, limit: int
) -> list[SimilarCharacter] | None:
    """Los `limit` personajes más cercanos a `character_id`, sin él. None si todavía no tiene vector."""
    source = session.get(CharacterEmbedding, character_id)
    if source is None:
        return None

    # Con un WHERE, el índice HNSW primero trae los más cercanos y después el filtro descarta: la lista podría quedar
    # corta. Con el escaneo iterativo (pgvector 0.8) sigue buscando hasta completar. `relaxed_order` puede devolverlos
    # apenas desordenados: se reordenan abajo. `SET LOCAL` dura lo que la transacción de este pedido.
    session.exec(text("SET LOCAL hnsw.iterative_scan = relaxed_order"))  # type: ignore[call-overload]

    distance = col(CharacterEmbedding.embedding).cosine_distance(source.embedding).label("distance")
    visible = or_(
        Character.owner_id == user_id,
        # Uno ajeno, solo si está publicado y tiene link (publicar lo asegura; esto lo vuelve a exigir).
        and_(col(Character.published_at).is_not(None), col(Character.share_token).is_not(None)),
    )
    query = (
        select(Character, distance, CharacterPortrait)
        .join(CharacterEmbedding, col(CharacterEmbedding.character_id) == col(Character.id))
        .outerjoin(CharacterPortrait, col(CharacterPortrait.character_id) == col(Character.id))
        .where(col(Character.id) != character_id, visible)
        .order_by(distance)
        .limit(limit)
    )
    rows = sorted(session.exec(query).all(), key=lambda row: row[1])
    return [_to_similar(character, dist, portrait, user_id) for character, dist, portrait in rows]


def _to_similar(
    character: Character, distance: float, portrait: CharacterPortrait | None, user_id: uuid.UUID
) -> SimilarCharacter:
    mine = character.owner_id == user_id
    ready = portrait is not None and portrait.status == PortraitStatus.ready
    return SimilarCharacter(
        id=character.id if mine else None,
        share_token=None if mine else character.share_token,
        mine=mine,
        name=character.name,
        species=character.species,
        class_ids=character.class_ids,
        level=character.level,
        locale=character.locale,
        similarity=round(1 - distance, 4),
        portrait=to_read(portrait) if ready else None,
    )
