"""Validación de payloads contra los esquemas de `schemas/`, generados desde `packages/rules/src/schema.ts`.

Es la fuente única del formato: el mismo esquema valida lo que guarda la API y lo que devuelva el generador LLM.
"""

import json
from functools import cache
from pathlib import Path

from jsonschema import Draft202012Validator

SCHEMAS_DIR = Path(__file__).resolve().parent / "schemas"


@cache
def load_schema(name: str) -> dict:
    """`name` es el nombre del archivo sin `.schema.json`: `character`, `monster`."""
    return json.loads((SCHEMAS_DIR / f"{name}.schema.json").read_text(encoding="utf-8"))


@cache
def _validator(name: str) -> Draft202012Validator:
    return Draft202012Validator(load_schema(name))


def validation_errors(name: str, payload: object) -> list[str]:
    """Errores contra el esquema completo (con `minimum`, `maximum` y `pattern`), ordenados por ruta."""
    errors = sorted(_validator(name).iter_errors(payload), key=lambda e: list(map(str, e.absolute_path)))
    return [f"{'/'.join(map(str, e.absolute_path)) or '(raíz)'}: {e.message}" for e in errors]
