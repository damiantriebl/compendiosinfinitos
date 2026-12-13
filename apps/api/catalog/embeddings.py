"""Vectores de los conjuros de la SRD (tabla `spell_embeddings`), para mostrarle al modelo los conjuros más cercanos a
la historia de un personaje.

Se embebe en inglés (nombre, escuela, nivel y descripción) aunque el personaje esté en otro idioma: el texto de la SRD
en inglés es el más completo y el modelo es multilingüe, así que la historia en español encuentra igual los conjuros.
Las tarjetas de usuario quedan afuera: no son de la SRD y su texto no es parte del catálogo común.
"""

from collections.abc import Sequence

from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col, select

from characters.models import utc_now
from embedder import Embedder, content_hash

from .models import FALLBACK_LOCALE, Spell, SpellEmbedding

# La descripción larga no aporta más al vector y agranda el pedido.
SPELL_DESCRIPTION_LIMIT = 2_000


def _english_first(texts: dict | None) -> str:
    """El texto en inglés; si falta, el primer idioma que haya."""
    if not texts:
        return ""
    return str(texts.get(FALLBACK_LOCALE) or next(iter(texts.values()), "") or "")


def spell_embedding_text(spell: Spell) -> str:
    """El texto que se embebe de un conjuro."""
    lines = [
        f"name: {_english_first(spell.names)}",
        f"school: {spell.school}",
        f"level: {spell.level}",
        _english_first(spell.descriptions).strip()[:SPELL_DESCRIPTION_LIMIT],
    ]
    return "\n".join(lines)


def refresh_spell_embeddings(session: Session, embedder: Embedder, spells: Sequence[Spell]) -> int:
    """Calcula el vector de los conjuros de la SRD que no lo tienen o cuyo texto (o modelo) cambió, en un solo pedido,
    y lo guarda. Ignora las tarjetas de usuario. Devuelve cuántos se pidieron."""
    srd = [spell for spell in spells if spell.owner_id is None and spell.id is not None]
    if not srd:
        return 0
    stored = {
        row.spell_id: row
        for row in session.exec(
            select(SpellEmbedding).where(col(SpellEmbedding.spell_id).in_([spell.id for spell in srd]))
        ).all()
    }
    pending: list[tuple[int, str, str]] = []
    for spell in srd:
        assert spell.id is not None
        text = spell_embedding_text(spell)
        digest = content_hash(text)
        current = stored.get(spell.id)
        if current is None or current.content_hash != digest or current.model != embedder.model:
            pending.append((spell.id, text, digest))
    if not pending:
        return 0

    vectors = embedder.embed([text for _, text, _ in pending])
    now = utc_now()
    rows = [
        {"spell_id": sid, "embedding": vector, "content_hash": digest, "model": embedder.model, "updated_at": now}
        for (sid, _, digest), vector in zip(pending, vectors, strict=True)
    ]
    statement = insert(SpellEmbedding).values(rows)
    statement = statement.on_conflict_do_update(
        index_elements=[SpellEmbedding.spell_id],
        set_={key: statement.excluded[key] for key in ("embedding", "content_hash", "model", "updated_at")},
    )
    session.exec(statement)  # type: ignore[call-overload]
    session.commit()
    return len(pending)


def rank_spells(session: Session, query: list[float], spell_ids: Sequence[int]) -> list[int]:
    """Los ids que tienen vector, del más cercano al más lejano a `query` (distancia coseno). Los que no tienen
    vector no aparecen."""
    if not spell_ids:
        return []
    distance = col(SpellEmbedding.embedding).cosine_distance(query)
    statement = (
        select(SpellEmbedding.spell_id).where(col(SpellEmbedding.spell_id).in_(list(spell_ids))).order_by(distance)
    )
    return list(session.exec(statement).all())
