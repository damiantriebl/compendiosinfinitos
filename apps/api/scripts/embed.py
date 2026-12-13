"""Calcula los vectores que faltan o quedaron viejos, por lotes: personajes («personajes parecidos») y conjuros de la
SRD (conjuros afines a la historia en el generador).

Sirve para los personajes guardados antes de los vectores, para los que fallaron al guardar (OpenAI caído), para los
conjuros recién sembrados (correrlo después de `db:seed`) y para reembeber todo después de cambiar `EMBEDDING_MODEL`.
Solo escribe en `character_embeddings` y `spell_embeddings`: se puede correr las veces que haga falta, y lo que ya está
al día no se vuelve a pedir (compara el hash del texto y el modelo).

Corre contra la base de `DATABASE_URL`. Para otro branch, sobrescribirla en el comando.

Uso: `pnpm --filter @repo/api db:embed [--batch 100]`
"""

import argparse
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlmodel import Session, col, select  # noqa: E402

from catalog.embeddings import refresh_spell_embeddings  # noqa: E402
from catalog.models import Spell  # noqa: E402
from characters.embeddings import refresh_embeddings  # noqa: E402
from characters.models import Character  # noqa: E402
from db import engine  # noqa: E402
from embedder import Embedder, get_embedder  # noqa: E402


def embed_in_batches(
    session: Session,
    embedder: Embedder,
    model: Any,
    refresh: Callable[[Session, Embedder, Sequence[Any]], int],
    batch_size: int,
    where: Any = None,
) -> tuple[int, int]:
    """Recorre `model` por id en lotes y llama a `refresh` con cada uno. Devuelve (embebidos, revisados)."""
    embedded = seen = 0
    last_id = None
    while True:
        # Por id y no con offset: así no se saltea nada aunque se guarden filas mientras corre.
        query = select(model).order_by(col(model.id)).limit(batch_size)
        if where is not None:
            query = query.where(where)
        if last_id is not None:
            query = query.where(col(model.id) > last_id)
        batch = session.exec(query).all()
        if not batch:
            break
        embedded += refresh(session, embedder, batch)
        seen += len(batch)
        last_id = batch[-1].id
        print(f"  {seen} revisados, {embedded} embebidos")
    return embedded, seen


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--batch", type=int, default=100, help="Filas por pedido a OpenAI.")
    args = parser.parse_args()

    embedder = get_embedder()
    if embedder is None:
        print("Falta OPENAI_API_KEY en apps/api/.env.")
        return 1

    print(f"Base: {engine.url.host} · modelo: {embedder.model}")
    with Session(engine) as session:
        print("Personajes:")
        characters = embed_in_batches(session, embedder, Character, refresh_embeddings, args.batch)
        # Las tarjetas de usuario no tienen vector: se filtran acá para no recorrerlas.
        print("Conjuros de la SRD:")
        spells = embed_in_batches(
            session, embedder, Spell, refresh_spell_embeddings, args.batch, where=col(Spell.owner_id).is_(None)
        )
    print(f"Listo: {characters[0]} de {characters[1]} personajes y {spells[0]} de {spells[1]} conjuros necesitaban vector.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
