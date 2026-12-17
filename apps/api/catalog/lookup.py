"""El `catalog` de un personaje: los conjuros, dotes, entradas del herbolario y objetos de la Forja que su payload
referencia por id.

El payload guarda solo ids (`spells: [3, 18]`; en el equipo `{"herb": 3}` o `{"forge": 7}`, y `{"forge": 7}` también en
las armas y la armadura); para mostrar la hoja hacen falta los nombres. Esto arma, con una consulta por tabla, el
`Catalog` que espera `Character.toSheetValues({ catalog })` de `@repo/rules` (`packages/rules/src/refs.ts`), ya en un
idioma. Los homebrew en línea no se tocan: ya traen su información.

Resuelve la SRD y **solo las tarjetas del dueño del personaje**: un payload armado a mano con ids ajenos no deja ver
tarjetas privadas, y un personaje compartido muestra las de su dueño (`docs/specs/user-cards.md`).

Los textos que faltan salen como `""` y no como `null`: la hoja ignora el texto vacío, pero un `null` lo escribiría.
"""

import re
import uuid
from collections.abc import Iterable
from typing import Any

from sqlmodel import Session, SQLModel, col, or_, select

from characters.models import Locale

from .models import Feat, ForgeItem, Herb, Monster, Spell, localized

# Una fila de una tabla con tarjetas (la SRD y las de los usuarios), y su modelo.
type Card = Spell | Feat | Herb | ForgeItem | Monster
type CardModel = type[Spell] | type[Feat] | type[Herb] | type[ForgeItem] | type[Monster]


class SpellInfoOut(SQLModel):
    """Misma forma que `SpellInfo` de `refs.ts`."""

    name: str
    lvl: int
    time: str
    range: str
    conc: bool
    ritual: bool
    mat: bool
    # La duración, que la hoja muestra en la columna de notas. Vacía si no está cargada (la SRD del seed).
    notes: str


class FeatInfoOut(SQLModel):
    """Misma forma que `FeatInfo` de `refs.ts`."""

    name: str
    desc: str


class HerbInfoOut(SQLModel):
    """Misma forma que `HerbInfo` de `refs.ts`: en el equipo solo se ve el nombre."""

    name: str


class ForgeInfoOut(SQLModel):
    """Misma forma que `ForgeInfo` de `refs.ts`. Los `stats` van porque la hoja calcula con ellos el ataque y la CA."""

    name: str
    category: str
    section: str
    stats: dict[str, Any]


class CatalogOut(SQLModel):
    """Por id. En JSON las claves salen como texto (`"3"`), que en JavaScript indexa igual que el número."""

    spells: dict[int, SpellInfoOut] = {}
    feats: dict[int, FeatInfoOut] = {}
    herbs: dict[int, HerbInfoOut] = {}
    forge: dict[int, ForgeInfoOut] = {}


def _ids(refs: Any) -> list[int]:
    """Los ids enteros de una lista de referencias; los homebrew (objetos) se ignoran. Sin repetidos, en orden."""
    if not isinstance(refs, list):
        return []
    # `bool` es subclase de `int` en Python: se excluye a mano.
    return list(dict.fromkeys(r for r in refs if isinstance(r, int) and not isinstance(r, bool) and r >= 1))


def _typed_ids(value: Any, key: str) -> list[int]:
    """Los ids de las referencias con tipo `key` (`{"herb": 3}`, `{"forge": 7}`), en una lista (`gear`, `weapons`) o
    sola (`armor`). Lo demás (texto, ids de tabla, homebrew, referencias de otro tipo) se ignora. Sin repetidos, en
    orden."""
    items = value if isinstance(value, list) else [value]
    refs = (item.get(key) for item in items if isinstance(item, dict))
    return list(dict.fromkeys(r for r in refs if isinstance(r, int) and not isinstance(r, bool) and r >= 1))


def spell_info(spell: Spell, locale: Locale) -> SpellInfoOut:
    return SpellInfoOut(
        name=localized(spell.names, locale) or str(spell.id),
        lvl=spell.level,
        time=localized(spell.casting_time, locale) or "",
        range=localized(spell.range, locale) or "",
        conc=spell.concentration,
        ritual=spell.ritual,
        mat=spell.material,
        notes=localized(spell.duration, locale) or "",
    )


def one_line(text: str) -> str:
    """Los saltos de línea pasan a un espacio. Igual que `oneLine` de `apps/web/lib/cards.ts`."""
    return re.sub(r"\s*\n\s*", " ", text).strip()


def feat_info(feat: Feat, locale: Locale) -> FeatInfoOut:
    # La hoja guarda una dote por línea («Nombre: descripción»): un párrafo de la SRD o de una tarjeta la partiría en
    # varias, y al guardar cada pedazo sería una dote homebrew. El modal de lectura sí muestra los párrafos.
    return FeatInfoOut(
        name=localized(feat.names, locale) or str(feat.id), desc=one_line(localized(feat.descriptions, locale) or "")
    )


def herb_info(herb: Herb, locale: Locale) -> HerbInfoOut:
    return HerbInfoOut(name=localized(herb.names, locale) or str(herb.id))


def forge_info(item: ForgeItem, locale: Locale) -> ForgeInfoOut:
    return ForgeInfoOut(
        name=localized(item.names, locale) or str(item.id), category=item.category, section=item.section, stats=item.stats or {}
    )


def visible_to(model: CardModel, owner_id: uuid.UUID | None) -> Any:
    """La SRD, más las tarjetas de `owner_id` si hay uno."""
    srd = col(model.owner_id).is_(None)
    return srd if owner_id is None else or_(srd, col(model.owner_id) == owner_id)


def _rows[T: (Spell, Feat, Herb, ForgeItem)](session: Session, model: type[T], ids: Iterable[int], owner_id: uuid.UUID | None) -> list[T]:
    ids = list(ids)
    if not ids:
        return []
    return list(session.exec(select(model).where(col(model.id).in_(ids), visible_to(model, owner_id))).all())


def catalog_for(session: Session, payload: dict[str, Any], locale: Locale, owner_id: uuid.UUID | None) -> CatalogOut:
    """El catálogo de los ids del payload, visto por `owner_id` (el dueño del personaje). Un id que no está en la base
    o es de otro usuario queda afuera: la hoja lo muestra tal cual."""
    spells = _rows(session, Spell, _ids(payload.get("spells")), owner_id)
    feats = _rows(session, Feat, _ids(payload.get("feats")), owner_id)
    herbs = _rows(session, Herb, _typed_ids(payload.get("gear"), "herb"), owner_id)
    forge_ids = (_typed_ids(payload.get(field), "forge") for field in ("gear", "weapons", "armor"))
    forge = _rows(session, ForgeItem, dict.fromkeys(i for ids in forge_ids for i in ids), owner_id)
    return CatalogOut(
        spells={s.id: spell_info(s, locale) for s in spells if s.id is not None},
        feats={f.id: feat_info(f, locale) for f in feats if f.id is not None},
        herbs={h.id: herb_info(h, locale) for h in herbs if h.id is not None},
        forge={i.id: forge_info(i, locale) for i in forge if i.id is not None},
    )
