"""El `catalog` de un personaje: los conjuros y dotes de la base que su payload referencia por id.

El payload guarda solo ids (`spells: [3, 18]`); para mostrar la hoja hacen falta los nombres. Esto arma, con una
consulta por tabla, el `Catalog` que espera `Character.toSheetValues({ catalog })` de `@repo/rules`
(`packages/rules/src/refs.ts`), ya en un idioma. Los homebrew en línea no se tocan: ya traen su información.

Los textos que faltan salen como `""` y no como `null`: la hoja ignora el texto vacío, pero un `null` lo escribiría.
"""

from collections.abc import Iterable
from typing import Any

from sqlmodel import Session, SQLModel, col, select

from characters.models import Locale

from .models import Feat, Spell, localized


class SpellInfoOut(SQLModel):
    """Misma forma que `SpellInfo` de `refs.ts`."""

    name: str
    lvl: int
    time: str
    range: str
    conc: bool
    ritual: bool
    mat: bool


class FeatInfoOut(SQLModel):
    """Misma forma que `FeatInfo` de `refs.ts`."""

    name: str
    desc: str


class CatalogOut(SQLModel):
    """Por id. En JSON las claves salen como texto (`"3"`), que en JavaScript indexa igual que el número."""

    spells: dict[int, SpellInfoOut] = {}
    feats: dict[int, FeatInfoOut] = {}


def _ids(refs: Any) -> list[int]:
    """Los ids enteros de una lista de referencias; los homebrew (objetos) se ignoran. Sin repetidos, en orden."""
    if not isinstance(refs, list):
        return []
    # `bool` es subclase de `int` en Python: se excluye a mano.
    return list(dict.fromkeys(r for r in refs if isinstance(r, int) and not isinstance(r, bool) and r >= 1))


def _spell_info(spell: Spell, locale: Locale) -> SpellInfoOut:
    return SpellInfoOut(
        name=localized(spell.names, locale) or str(spell.id),
        lvl=spell.level,
        time=localized(spell.casting_time, locale) or "",
        range=localized(spell.range, locale) or "",
        conc=spell.concentration,
        ritual=spell.ritual,
        mat=spell.material,
    )


def _feat_info(feat: Feat, locale: Locale) -> FeatInfoOut:
    return FeatInfoOut(name=localized(feat.names, locale) or str(feat.id), desc=localized(feat.descriptions, locale) or "")


def _rows[T: SQLModel](session: Session, model: type[T], ids: Iterable[int]) -> list[T]:
    ids = list(ids)
    if not ids:
        return []
    return list(session.exec(select(model).where(col(model.id).in_(ids))).all())  # type: ignore[attr-defined]


def catalog_for(session: Session, payload: dict[str, Any], locale: Locale) -> CatalogOut:
    """El catálogo de los ids del payload. Un id que no está en la base queda afuera: la hoja lo muestra tal cual."""
    spells = _rows(session, Spell, _ids(payload.get("spells")))
    feats = _rows(session, Feat, _ids(payload.get("feats")))
    return CatalogOut(
        spells={s.id: _spell_info(s, locale) for s in spells},
        feats={f.id: _feat_info(f, locale) for f in feats},
    )
