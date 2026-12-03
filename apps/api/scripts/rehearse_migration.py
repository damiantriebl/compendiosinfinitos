"""Ensaya las migraciones de Alembic en un branch efímero de Neon antes de aplicarlas en `dev` o `main`.

Crea un branch hijo del padre (por defecto `dev`, con sus datos), corre ahí:
  1. `alembic upgrade head`
  2. `alembic check`        → falla si hay cambios en los modelos sin migración
  3. `alembic downgrade -1` → la última migración se puede revertir
  4. `alembic upgrade head` → y volver a aplicar
y borra el branch al final, salga bien o mal (salvo `--keep`).

Uso: `pnpm --filter @repo/api db:rehearse [--parent main] [--keep]`
Necesita `NEON_API_KEY` en el entorno o en `apps/api/.env`.
"""

import argparse
import os
import subprocess
import sys
import time
from datetime import UTC, datetime
from pathlib import Path

import httpx
from dotenv import dotenv_values

API_DIR = Path(__file__).resolve().parent.parent
NEON_API = "https://console.neon.tech/api/v2"
DEFAULT_PROJECT_ID = "rapid-grass-60597969"  # compendios-infinitos (ver docs/database.md)

STEPS: list[tuple[str, list[str]]] = [
    ("upgrade head", ["upgrade", "head"]),
    ("check (modelos sin migración)", ["check"]),
    ("downgrade -1 (reversible)", ["downgrade", "-1"]),
    ("upgrade head (de nuevo)", ["upgrade", "head"]),
]


def _env(name: str, default: str | None = None) -> str | None:
    return os.environ.get(name) or dotenv_values(API_DIR / ".env").get(name) or default


class Neon:
    def __init__(self, api_key: str, project_id: str) -> None:
        self.project_id = project_id
        self.client = httpx.Client(
            base_url=f"{NEON_API}/projects/{project_id}",
            headers={"Authorization": f"Bearer {api_key}", "Accept": "application/json"},
            timeout=60,
        )

    def branch_id(self, name: str) -> str:
        branches = self.client.get("/branches").raise_for_status().json()["branches"]
        for branch in branches:
            if branch["name"] == name or branch["id"] == name:
                return branch["id"]
        raise SystemExit(f"No existe el branch '{name}' en el proyecto {self.project_id}.")

    def wait(self, operations: list[dict]) -> None:
        """Espera a que terminen las operaciones (crear branch, levantar compute)."""
        for op in operations:
            for _ in range(120):
                status = self.client.get(f"/operations/{op['id']}").raise_for_status().json()["operation"]["status"]
                if status == "finished":
                    break
                if status in ("failed", "error", "cancelled"):
                    raise SystemExit(f"La operación {op['action']} de Neon terminó en '{status}'.")
                time.sleep(1)

    def create_branch(self, parent_id: str, name: str) -> tuple[str, str]:
        body = {"branch": {"parent_id": parent_id, "name": name}, "endpoints": [{"type": "read_write"}]}
        data = self.client.post("/branches", json=body).raise_for_status().json()
        branch_id = data["branch"]["id"]
        try:
            self.wait(data.get("operations", []))
            # Algunas respuestas traen la URI directa (sin pooler, la que necesita Alembic) y otras no.
            uris = data.get("connection_uris")
            url = uris[0]["connection_uri"] if uris else self.connection_uri(branch_id)
        except BaseException:
            # Si no se pudo preparar, el branch no puede quedar huérfano.
            self.delete_branch(branch_id)
            raise
        return branch_id, url

    def connection_uri(self, branch_id: str) -> str:
        """URI directa (sin pooler) del branch, con la base y el rol dueño heredados del padre."""
        database = self.client.get(f"/branches/{branch_id}/databases").raise_for_status().json()["databases"][0]
        params = {
            "branch_id": branch_id,
            "database_name": database["name"],
            "role_name": database["owner_name"],
            "pooled": "false",
        }
        return self.client.get("/connection_uri", params=params).raise_for_status().json()["uri"]

    def delete_branch(self, branch_id: str) -> None:
        self.client.delete(f"/branches/{branch_id}").raise_for_status()


def run_alembic(args: list[str], url: str) -> bool:
    env = {**os.environ, "DATABASE_URL": url, "DATABASE_URL_UNPOOLED": url}
    result = subprocess.run([sys.executable, "-m", "alembic", *args], cwd=API_DIR, env=env)
    return result.returncode == 0


def main() -> int:
    # La consola de Windows usa cp1252 y rompe con las flechas y tildes.
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--parent", default="dev", help="Branch del que se copia (nombre o id). Por defecto: dev.")
    parser.add_argument("--keep", action="store_true", help="No borrar el branch al terminar, para inspeccionarlo.")
    args = parser.parse_args()

    api_key = _env("NEON_API_KEY")
    if not api_key:
        print("Falta NEON_API_KEY (consola de Neon → Account settings → API keys). Ver apps/api/.env.example.")
        return 2
    neon = Neon(api_key, _env("NEON_PROJECT_ID", DEFAULT_PROJECT_ID))

    name = f"rehearsal-{datetime.now(UTC):%Y%m%d-%H%M%S}"
    print(f"→ Creando branch '{name}' desde '{args.parent}'…")
    branch_id, url = neon.create_branch(neon.branch_id(args.parent), name)

    results: list[tuple[str, bool]] = []
    try:
        for label, alembic_args in STEPS:
            print(f"\n→ alembic {' '.join(alembic_args)}")
            ok = run_alembic(alembic_args, url)
            results.append((label, ok))
            if not ok:
                break
    finally:
        if args.keep:
            print(f"\n→ Branch conservado: {name} ({branch_id}). Borralo a mano cuando termines.")
        else:
            neon.delete_branch(branch_id)
            print(f"\n→ Branch '{name}' borrado.")

    print("\nResumen:")
    for label, ok in results:
        print(f"  {'OK    ' if ok else 'FALLÓ '} {label}")
    for label, _ in STEPS[len(results):]:
        print(f"  —      {label} (no se corrió)")

    passed = len(results) == len(STEPS) and all(ok for _, ok in results)
    print("\nListo: la migración se puede aplicar." if passed else "\nNo apliques la migración todavía.")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
