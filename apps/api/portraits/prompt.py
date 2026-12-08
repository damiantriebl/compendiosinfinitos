"""El prompt del retrato, armado con una plantilla a partir de la ficha guardada. Funciones puras: no tocan la base.

Entra solo lo que se ve. Los ids de la ficha ya están en inglés (`studded_leather`, `longsword`), así que especie,
clase, armadura y armas salen sin traducir nada. El único texto libre es `look` (el aspecto), que llega ya traducido.

Quedan afuera a propósito `story` y `chronicle` (el trasfondo es privado y no describe la imagen), el nombre (el
modelo tiende a escribirlo en la lámina) y lo que no se ve: trasfondo, alineamiento, rasgos, dotes y conjuros.
"""

import re
from typing import Any

from characters.summary import FALLBACK_CLASS, summarize

from .style import COMPOSITION, STYLE

# El aspecto ocupa la parte del prompt que más importa. Más largo que esto empuja el estilo fuera de lo que el
# modelo lee.
MAX_LOOK_CHARS = 450
MAX_WEAPONS = 2
# Armaduras cuyo id no alcanza para entenderlas sin la palabra "armor" (`leather`, `plate`).
BARE_ARMOR = {"padded", "leather", "studded_leather", "hide", "splint", "plate", "half_plate"}


def humanize(identifier: str) -> str:
    """`studded_leather` → `studded leather`. Un texto homebrew queda como está."""
    return " ".join(identifier.replace("_", " ").split())


def with_article(noun: str) -> str:
    return f"{'An' if noun[:1].lower() in 'aeiou' else 'A'} {noun}"


def clip(text: str, limit: int) -> str:
    """Corta en el último espacio antes del límite, para no dejar una palabra por la mitad."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",;:")


def join_list(items: list[str]) -> str:
    """`a, b and c`."""
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


# Cómo se nombra cada género en el prompt. Sin género, la variable queda vacía y la especie hace de sustantivo.
GENDER_WORDS = {"male": "male", "female": "female", "nonbinary": "androgynous"}
TEMPLATE_VARIABLE = re.compile(r"\{(\w+)\}")
# Un espacio que quedó antes de un signo, al vaciarse una variable: `fighter ,` → `fighter,`.
PUNCTUATION_GAP = re.compile(r"\s+([,.;:!?])")
# Dos comas seguidas, cuando la variable vacía estaba entre ellas: `elf, , scarred` → `elf, scarred`.
REPEATED_COMMA = re.compile(r",(?:\s*,)+")
# Un artículo suelto seguido de la primera letra de la palabra siguiente.
ARTICLE = re.compile(r"\b([Aa]n?) (\w)")


def template_values(payload: dict[str, Any]) -> dict[str, str]:
    """Los valores de las variables de `portrait`, leídos de la ficha: si el usuario cambia la clase, el prompt
    cambia solo."""
    role = summarize(payload)["class_ids"][0]
    return {
        "gender": GENDER_WORDS.get(str(payload.get("gender")), ""),
        "species": humanize(str(payload.get("species") or "human")),
        "class": "" if role == FALLBACK_CLASS else humanize(role),
    }


def resolve_template(template: str, payload: dict[str, Any]) -> str:
    """`A {gender} {species} {class}` → `A female dwarf fighter`. Una variable desconocida o vacía desaparece sin
    dejar espacios dobles, y el artículo inicial se ajusta a la palabra que queda (`A elf` → `An elf`)."""
    values = template_values(payload)
    text = TEMPLATE_VARIABLE.sub(lambda match: values.get(match.group(1), ""), template)
    text = " ".join(text.split())
    text = PUNCTUATION_GAP.sub(r"\1", text)
    text = REPEATED_COMMA.sub(",", text)
    return ARTICLE.sub(lambda m: fix_article(m.group(1), m.group(2)), text)


def fix_article(article: str, next_letter: str) -> str:
    """`a`/`an` según la letra que sigue, respetando la mayúscula."""
    right = "an" if next_letter.lower() in "aeiou" else "a"
    return (right.capitalize() if article[0].isupper() else right) + " " + next_letter


def subject(payload: dict[str, Any]) -> str:
    """`A dwarf fighter`. En multiclase cuenta la clase inicial; sin clase de aventurero, solo la especie."""
    species = humanize(str(payload.get("species") or "human"))
    role = summarize(payload)["class_ids"][0]
    return with_article(species if role == FALLBACK_CLASS else f"{species} {humanize(role)}")


def _named(item: Any, forge_names: dict[int, str], free_text: bool) -> str | None:
    """El nombre visible de un arma o armadura: un id de tabla, un objeto de la Forja o, si está en inglés, un
    homebrew."""
    if isinstance(item, str):
        return humanize(item)
    if isinstance(item, dict):
        if isinstance(item.get("forge"), int):
            return forge_names.get(item["forge"])
        if free_text and isinstance(item.get("name"), str):
            return humanize(item["name"])
    return None


def equipment(payload: dict[str, Any], forge_names: dict[int, str], *, free_text: bool) -> str | None:
    """`Wearing chain mail, carrying a longsword and a shield.` `free_text` dice si los nombres homebrew están en
    inglés; si no, se saltean."""
    worn = None
    armor = payload.get("armor")
    if isinstance(armor, str):
        worn = f"{humanize(armor)} armor" if armor in BARE_ARMOR else humanize(armor)
    elif armor is not None:
        worn = _named(armor, forge_names, free_text)

    weapons = payload.get("weapons") if isinstance(payload.get("weapons"), list) else []
    carried = [name for item in weapons if (name := _named(item, forge_names, free_text))][:MAX_WEAPONS]
    carried = [with_article(name).lower() for name in dict.fromkeys(carried)]
    if payload.get("shield") is True:
        carried.append("a shield")

    parts = []
    if worn:
        parts.append(f"wearing {worn}")
    if carried:
        parts.append("carrying " + join_list(carried))
    if not parts:
        return None
    sentence = ", ".join(parts)
    return sentence[0].upper() + sentence[1:] + "."


def build_prompt(
    payload: dict[str, Any],
    *,
    look: str | None,
    forge_names: dict[int, str],
    free_text: bool,
    description: str | None = None,
) -> str:
    """Sujeto, aspecto, equipo, encuadre y estilo, en ese orden: lo propio del personaje va primero.

    `description` es el `portrait` de la ficha ya resuelto: trae sujeto y aspecto juntos, así que reemplaza a
    ambos. Sin él, `look` es el aspecto ya en inglés (o `None`). Una ficha vieja, sin aspecto ni equipo, da igual un
    prompt válido con la especie y la clase.
    """
    if description and description.strip():
        text = clip(description, MAX_LOOK_CHARS)
        parts = [text if text.endswith((".", "!", "?")) else text + "."]
    else:
        parts = [subject(payload) + "."]
    if not description and look and look.strip():
        text = clip(look, MAX_LOOK_CHARS)
        parts.append(text if text.endswith((".", "!", "?")) else text + ".")
    gear = equipment(payload, forge_names, free_text=free_text)
    if gear:
        parts.append(gear)
    parts += [COMPOSITION, STYLE]
    return " ".join(parts)
