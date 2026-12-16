"""Carga los datos de ejemplo en `dev`: hoy, el catálogo de conjuros, dotes, el herbolario, la Forja y el Bestiario
(`seeds/*.json`).

Se niega a correr si `DATABASE_URL` no es el branch `dev` (lo compara con el endpoint de `dev`), para no sembrar
`main` por error. `--force` saltea ese control, por ejemplo para un branch efímero.

Uso: `pnpm --filter @repo/api db:seed [--force]`
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlmodel import Session  # noqa: E402

from catalog.seed import seed_catalog  # noqa: E402
from db import engine  # noqa: E402

# Endpoint del branch `dev` del proyecto compendios-infinitos (ver docs/database.md).
DEV_ENDPOINT = "ep-orange-cell-b6iqinht"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="Sembrar aunque la URL no sea la de dev.")
    args = parser.parse_args()

    host = engine.url.host or ""
    if DEV_ENDPOINT not in host and not args.force:
        print(f"La URL apunta a {host}, no a dev ({DEV_ENDPOINT}). Usá --force si es a propósito.")
        return 1

    with Session(engine) as session:
        counts = seed_catalog(session)
        session.commit()
    print(f"Catálogo cargado en {host}: " + ", ".join(f"{k}={v}" for k, v in counts.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
