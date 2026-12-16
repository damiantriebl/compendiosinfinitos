"""Columnas de `monsters` que salen del payload: lo que se filtra y se ordena en SQL.

El cálculo de los PG replica `Monster.hp` de `packages/rules/src/monster.ts` (dados del tamaño + CON por dado, o
`over.hp`). Es una copia chica a mano, como `characters/summary.py`; `tests/test_monsters.py` la compara con los PG
que imprime la SRD.
"""

from typing import Any

# `SIZES` de `packages/rules/src/tables.ts`: id → dado de golpe.
HIT_DIE = {"T": 4, "S": 6, "M": 8, "L": 10, "H": 12, "G": 20}


def cr_value(cr: str) -> float:
    """«1/4» → 0.25, «10» → 10.0."""
    num, _, den = cr.partition("/")
    return int(num) / int(den) if den else float(num)


def hit_points(payload: dict[str, Any]) -> int:
    """PG promedio: `over.hp`, o el promedio de `hd` dados del tamaño más CON por dado (mínimo 1)."""
    override = (payload.get("over") or {}).get("hp")
    if override is not None:
        return int(override)
    count, die = int(payload["hd"]), HIT_DIE[payload["size"]]
    con = (int(payload["abilities"]["CON"]) - 10) // 2
    return max(1, count * (die + 1) // 2 + count * con)


def monster_columns(payload: dict[str, Any]) -> dict[str, Any]:
    """Las copias del payload que guarda la fila. El payload ya pasó por `validation_errors("monster", …)`."""
    return {
        "cr": payload["cr"],
        "cr_value": cr_value(payload["cr"]),
        "size": payload["size"],
        "type": payload["type"],
        "alignment": payload.get("align", "U"),
        "ac": int(payload["ac"]),
        "hp": hit_points(payload),
    }
