"""Columnas que se derivan del payload para listar y filtrar sin abrir el JSON.

Replican `Character.readClasses` de `packages/rules/src/character.ts`, para que `level` coincida con lo que
muestra la hoja. El payload ya llega validado contra `character.schema.json`.
"""

from typing import Any, TypedDict

MAX_LEVEL = 20
FALLBACK_CLASS = "civilian"


class SummaryFields(TypedDict):
    name: str
    species: str
    class_ids: list[str]
    level: int


def _root_level(payload: dict[str, Any]) -> int:
    return min(max(int(payload.get("lvl", 1)), 1), MAX_LEVEL)


def summarize(payload: dict[str, Any]) -> SummaryFields:
    cls = payload["cls"]
    if isinstance(cls, list):
        # Multiclase: el orden importa (la primera es la clase inicial); una clase repetida suma sus niveles.
        levels: dict[str, int] = {}
        for entry in cls:
            levels[entry["id"]] = levels.get(entry["id"], 0) + entry["lvl"]
        class_ids = list(levels) or [FALLBACK_CLASS]
        level = min(sum(levels.values()), MAX_LEVEL) if levels else _root_level(payload)
    else:
        class_ids = [cls]
        level = _root_level(payload)
    return {"name": payload["name"], "species": payload["species"], "class_ids": class_ids, "level": level}
