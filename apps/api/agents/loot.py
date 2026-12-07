"""
Tesoro: objetos mágicos, pociones y pergaminos tirados con la semilla en las tablas A–E.

Las tablas y la receta salen de `schemas/loot-tables.json`, que escribe un test desde `packages/rules/src/loot.ts`
(la misma fuente que usa el mock de la web). El modelo no los elige: el código los tira apenas conoce el nivel.

Cada tirada es un d100 en la tabla de la receta: 1–90 es un ítem de esa tabla y 91–100 pasa a la siguiente, más
rara (y puede encadenar). En la última (E), 91–100 vuelve a tirar en la E.
"""

import json
import random
from collections import Counter
from functools import cache
from typing import Literal

from payloads import SCHEMAS_DIR

EquipmentLevel = Literal["basic", "intermediate", "full"]
BackstoryLength = Literal["short", "medium", "long"]
LootKind = Literal["item", "potion", "scroll"]
Loot = dict[LootKind, list[str]]

# Campo del payload de cada tipo cuando el tesoro va a la hoja 3.
LOOT_FIELDS: dict[LootKind, str] = {"item": "items", "potion": "potions", "scroll": "scrolls"}
MAX_LEVEL = 20


@cache
def load_tables() -> dict:
    return json.loads((SCHEMAS_DIR / "loot-tables.json").read_text(encoding="utf-8"))


def recipe(equipment: EquipmentLevel, level: int) -> list[dict]:
    """Las tiradas (`{kind, letter, count}`) para un nivel de equipo y de personaje. Fuera de 1–20 se acota."""
    bands = load_tables()["recipes"][equipment]
    clamped = min(max(level, 1), MAX_LEVEL)
    return next((band for band in bands if clamped <= band["maxLevel"]), bands[-1])["rolls"]


def roll_entry(kind: LootKind, letter: str, rng: random.Random) -> dict:
    """Un d100 en la tabla `letter` de `kind`, con el salto de 91–100 a la tabla siguiente."""
    tables = load_tables()
    letters = tables["letters"]
    index = letters.index(letter)
    while True:
        roll = rng.randint(1, 100)
        if roll < tables["escalateFrom"]:
            entries = tables["tables"][kind][letters[index]]
            return next(entry for entry in entries if entry["from"] <= roll <= entry["to"])
        index = min(index + 1, len(letters) - 1)


def roll_loot(seed: float, equipment: EquipmentLevel, level: int, locale: str) -> Loot:
    """Tira la receta entera y la escribe en `locale`. Los repetidos van juntos («Poción de curación ×2»).

    Usa su propio generador (`{seed}:loot`): las tiradas de puntuaciones no cambian por tener o no tesoro.
    """
    rng = random.Random(f"{seed}:loot")
    counts: dict[LootKind, Counter[str]] = {kind: Counter() for kind in LOOT_FIELDS}
    for roll in recipe(equipment, level):
        for _ in range(roll["count"]):
            entry = roll_entry(roll["kind"], roll["letter"], rng)
            counts[roll["kind"]][entry["name"][locale]] += 1
    # `Counter` respeta el orden en que salió cada nombre.
    return {
        kind: [name if n == 1 else f"{name} ×{n}" for name, n in counter.items()] for kind, counter in counts.items()
    }


def is_extended(equipment: EquipmentLevel, backstory: BackstoryLength) -> bool:
    """Historia larga o full equipado: la hoja suma la página 3, y el tesoro va en sus recuadros."""
    return equipment == "full" or backstory == "long"


def place_loot(payload: dict, loot: Loot, *, extended: bool) -> dict:
    """Pone el tesoro en el payload: en sus campos (hoja 3) si es extenso, o al final de `gear` si no."""
    out = dict(payload)
    if extended:
        for kind, field in LOOT_FIELDS.items():
            if loot[kind]:
                out[field] = loot[kind]
        return out
    extra = [line for kind in LOOT_FIELDS for line in loot[kind]]
    if extra:
        out["gear"] = [*out.get("gear", []), *extra]
    return out
