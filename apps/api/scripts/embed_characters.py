"""Calcula los vectores de «personajes parecidos» que faltan o quedaron viejos, por lotes.

Sirve para los personajes guardados antes de los vectores, para los que fallaron al guardar (OpenAI caído) y para
reembeber todo después de cambiar `EMBEDDING_MODEL`. Solo escribe en `character_embeddings`: se puede correr las veces
que haga falta, y lo que ya está al día no se vuelve a pedir (compara el hash del texto y el modelo).

Corre contra la base de `DATABASE_URL`. Para otro branch, sobrescribirla en el comando.

Uso: `pnpm --filter @repo/api db:embed [--batch 100]`
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlmodel import Session, col, select  # noqa: E402

from characters.embeddings import refresh_embeddings  # noqa: E402
from characters.models import Character  # noqa: E402
from db import engine  # noqa: E402
from embedder import get_embedder  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--batch", type=int, default=100, help="Personajes por pedido a OpenAI.")
    args = parser.parse_args()

    embedder = get_embedder()
    if embedder is None:
        print("Falta OPENAI_API_KEY en apps/api/.env.")
        return 1

    print(f"Base: {engine.url.host} · modelo: {embedder.model}")
    embedded = seen = 0
    last_id = None
    with Session(engine) as session:
        while True:
            # Por id y no con offset: así no se saltea nada aunque se guarden personajes mientras corre.
            query = select(Character).order_by(col(Character.id)).limit(args.batch)
            if last_id is not None:
                query = query.where(col(Character.id) > last_id)
            batch = session.exec(query).all()
            if not batch:
                break
            embedded += refresh_embeddings(session, embedder, batch)
            seen += len(batch)
            last_id = batch[-1].id
            print(f"  {seen} revisados, {embedded} embebidos")
    print(f"Listo: {embedded} de {seen} personajes necesitaban vector.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
