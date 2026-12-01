"""Rutas del catálogo: `/conjuros` y `/dotes`. Rutas y parámetros en español; claves JSON en inglés.

El orden de `/conjuros` por `(level, id)` es parte del contrato: el generador arma con esa lista el `enum` de
candidatos, y si el orden cambiara entre pedidos, la gramática no se podría cachear.
"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlmodel import col, select

from characters.models import Locale
from db import SessionDep

from .models import Feat, FeatRead, FeatSummary, Spell, SpellClass, SpellRead, SpellSummary, localized

spells_router = APIRouter(prefix="/conjuros", tags=["catalog"])
feats_router = APIRouter(prefix="/dotes", tags=["catalog"])

LocaleQuery = Annotated[Locale, Query(description="Idioma de los textos; si falta la traducción, sale en inglés.")]


def _spell_summary(spell: Spell, locale: Locale) -> SpellSummary:
    return SpellSummary(id=spell.id, level=spell.level, name=localized(spell.names, locale) or "", school=spell.school)


@spells_router.get("", response_model=list[SpellSummary])
def list_spells(
    session: SessionDep,
    clase: Annotated[str | None, Query(max_length=20, description="Id de clase en inglés: `druid`.")] = None,
    nivel_max: Annotated[int | None, Query(ge=0, le=9, description="Nivel máximo de conjuro; 0 = solo trucos.")] = None,
    locale: LocaleQuery = Locale.es,
) -> list[SpellSummary]:
    query = select(Spell)
    if clase:
        query = query.join(SpellClass, col(SpellClass.spell_id) == col(Spell.id)).where(SpellClass.class_id == clase)
    if nivel_max is not None:
        query = query.where(col(Spell.level) <= nivel_max)
    query = query.order_by(col(Spell.level), col(Spell.id))
    return [_spell_summary(spell, locale) for spell in session.exec(query).all()]


@spells_router.get("/{spell_id}", response_model=SpellRead)
def read_spell(spell_id: int, session: SessionDep, locale: LocaleQuery = Locale.es) -> SpellRead:
    spell = session.get(Spell, spell_id)
    if spell is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conjuro no encontrado.")
    classes = session.exec(
        select(SpellClass.class_id).where(SpellClass.spell_id == spell_id).order_by(col(SpellClass.class_id))
    ).all()
    return SpellRead(
        **_spell_summary(spell, locale).model_dump(),
        description=localized(spell.descriptions, locale) or "",
        casting_time=localized(spell.casting_time, locale) or "",
        range=localized(spell.range, locale) or "",
        concentration=spell.concentration,
        ritual=spell.ritual,
        material=spell.material,
        classes=list(classes),
        source=spell.source,
    )


@feats_router.get("", response_model=list[FeatSummary])
def list_feats(
    session: SessionDep,
    categoria: Annotated[str | None, Query(max_length=20, description="`origin`, `general`, `fighting_style` o `epic_boon`.")] = None,
    locale: LocaleQuery = Locale.es,
) -> list[FeatSummary]:
    query = select(Feat)
    if categoria:
        query = query.where(Feat.category == categoria)
    query = query.order_by(col(Feat.id))
    return [FeatSummary(id=f.id, category=f.category, name=localized(f.names, locale) or "") for f in session.exec(query).all()]


@feats_router.get("/{feat_id}", response_model=FeatRead)
def read_feat(feat_id: int, session: SessionDep, locale: LocaleQuery = Locale.es) -> FeatRead:
    feat = session.get(Feat, feat_id)
    if feat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dote no encontrada.")
    return FeatRead(
        id=feat.id,
        category=feat.category,
        name=localized(feat.names, locale) or "",
        description=localized(feat.descriptions, locale) or "",
        prerequisite=localized(feat.prerequisite, locale),
        source=feat.source,
    )
