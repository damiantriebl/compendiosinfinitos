"""
Las puntuaciones del personaje: las tira el código, nunca el modelo. El modelo solo dice el orden (cuál más alta).

Espejo de `packages/rules/src/dice.ts` y `scoring.ts`: si cambia una regla allá, cambia acá.
"""

import random
from typing import Literal

ABILITIES = ("STR", "DEX", "CON", "INT", "WIS", "CHA")

# - standard: 4d6 descartando el dado más bajo; la gente común (`civilian`), 3d6.
# - heroic: 7 grupos de 4d6 volviendo a tirar los 1 y descartando el dado más bajo; se descarta el grupo más bajo.
# - points: compra de puntos (27 puntos, de 8 a 15); el generador reparte siempre el mismo arreglo.
AbilityMethod = Literal["standard", "heroic", "points"]

# Cuesta justo 27 puntos: 9 + 7 + 5 + 4 + 2 + 0.
POINT_BUY_ARRAY = (15, 14, 13, 12, 10, 8)


def heroic_score(rng: random.Random) -> int:
    """4d6 volviendo a tirar los 1, con los 3 mejores (6–18). Volver a tirar un 1 es lo mismo que tirar 1d5+1."""
    return sum(sorted(rng.randint(2, 6) for _ in range(4))[1:])


def roll_scores(seed: float | None, class_id: str, method: AbilityMethod = "standard") -> list[int]:
    """Seis puntuaciones. Misma semilla, clase y método, mismas tiradas.

    Solo el estándar distingue a la gente común: quien pide heroico o por puntos lo pide para todos.
    """
    if method == "points":
        return list(POINT_BUY_ARRAY)
    rng = random.Random(seed)
    if method == "heroic":
        return sorted((heroic_score(rng) for _ in range(7)), reverse=True)[:6]
    if class_id == "civilian":
        return [sum(rng.randint(1, 6) for _ in range(3)) for _ in range(6)]
    return [sum(sorted(rng.randint(1, 6) for _ in range(4))[1:]) for _ in range(6)]


def assign_rolls(rolls: list[int], abilities: dict[str, int]) -> dict[str, int]:
    """La puntuación más alta del modelo recibe la tirada más alta, y así hacia abajo."""
    ranked = sorted(ABILITIES, key=lambda ability: -abilities.get(ability, 0))
    return dict(zip(ranked, sorted(rolls, reverse=True)))
