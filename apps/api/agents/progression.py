"""
Cuántos conjuros y dotes tocan por clase y nivel. Datos de las tablas "Features" de la SRD 5.2.1 (CC-BY-4.0).

Quedan afuera: Mystic Arcanum, los conjuros siempre preparados de las subclases y los que dan dotes o especies.
"""

import math

CASTER_TYPE = {
    "bard": "full",
    "cleric": "full",
    "druid": "full",
    "sorcerer": "full",
    "wizard": "full",
    "paladin": "half",
    "ranger": "half",
    "warlock": "pact",
}

# Trucos en niveles 1-3, 4-9 y 10+.
CANTRIPS = {
    "bard": (2, 3, 4),
    "cleric": (3, 4, 5),
    "druid": (2, 3, 4),
    "sorcerer": (4, 5, 6),
    "warlock": (2, 3, 4),
    "wizard": (3, 4, 5),
}

# Conjuros preparados de nivel 1 en adelante; la posición es el nivel de la clase menos 1.
_FULL = (4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22)
_HALF = (2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15)
PREPARED = {
    "bard": _FULL,
    "cleric": _FULL,
    "druid": _FULL,
    "sorcerer": (2, 4, *_FULL[2:]),
    "wizard": (4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25),
    "warlock": (2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15),
    "paladin": _HALF,
    "ranger": _HALF,
}

# Dote de origen que da cada trasfondo de la SRD (id en `seeds/feats.json`).
BACKGROUND_FEATS = {"acolyte": 2, "criminal": 1, "sage": 2, "soldier": 3}
# Dotes con puntuación mínima: id → (alcanza con una de estas, valor).
FEAT_ABILITY_PREREQUISITES = {6: (("STR", "DEX"), 13)}
# "Mejora de puntuación de característica": no se ofrece, porque elegirla no subiría las puntuaciones.
EXCLUDED_FEATS = frozenset({5})


def _clamp(level: int) -> int:
    return min(max(level, 1), 20)


def max_spell_level(class_id: str, level: int) -> int:
    level = _clamp(level)
    match CASTER_TYPE.get(class_id):
        case "full":
            return min(9, math.ceil(level / 2))
        case "half":
            return math.ceil(level / 4)
        case "pact":
            return min(5, math.ceil(level / 2))
        case _:
            return 0


def cantrip_count(class_id: str, level: int) -> int:
    if class_id not in CANTRIPS:
        return 0
    level = _clamp(level)
    return CANTRIPS[class_id][(level >= 4) + (level >= 10)]


def prepared_count(class_id: str, level: int) -> int:
    return PREPARED[class_id][_clamp(level) - 1] if class_id in PREPARED else 0


def general_feat_count(class_id: str, level: int) -> int:
    """Los niveles que dan "Ability Score Improvement" (una dote general)."""
    levels = {4, 8, 12, 16}
    if class_id == "fighter":
        levels |= {6, 14}
    elif class_id == "rogue":
        levels.add(10)
    return sum(level >= required for required in levels)


def fighting_style_count(class_id: str, level: int, sub: str | None) -> int:
    first = {"fighter": 1, "paladin": 2, "ranger": 2}.get(class_id)
    if first is None or level < first:
        return 0
    return 2 if sub == "champion" and level >= 7 else 1
