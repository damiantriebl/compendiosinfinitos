"""Tablas del catálogo: `spells`, `spell_classes` y `feats`.

Los ids son **fijos**: vienen del archivo de datos (`seeds/*.json`), nunca de una secuencia, y no se reusan. Así un
payload guardado (`spells: [3, 18]`) apunta al mismo conjuro en `dev`, `test` y `main`.

Los textos van por idioma en JSONB (`{ "es": …, "en": …, "pt": … }`); `localized` elige uno con fallback a `en`.
"""

from typing import Any

from sqlalchemy import Column, ForeignKey, Index, Integer, SmallInteger, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, SQLModel

from characters.models import Locale

FALLBACK_LOCALE = Locale.en


def localized(texts: dict[str, str] | None, locale: Locale) -> str | None:
    """El texto en `locale`; si falta esa traducción, en inglés; si tampoco, el primero que haya."""
    if not texts:
        return None
    return texts.get(locale) or texts.get(FALLBACK_LOCALE) or next(iter(texts.values()), None)


class Spell(SQLModel, table=True):
    __tablename__ = "spells"

    # `autoincrement=False`: sin secuencia, el id lo pone siempre el archivo de datos.
    id: int = Field(sa_column=Column(Integer, primary_key=True, autoincrement=False))
    # 0 = truco.
    level: int = Field(sa_type=SmallInteger)
    # Id en inglés: `evocation`.
    school: str = Field(sa_type=String(20))
    names: dict[str, Any] = Field(sa_type=JSONB)
    descriptions: dict[str, Any] = Field(sa_type=JSONB)
    casting_time: dict[str, Any] = Field(sa_type=JSONB)
    range: dict[str, Any] = Field(sa_type=JSONB)
    concentration: bool = False
    ritual: bool = False
    material: bool = False
    source: str = Field(default="srd-5.2", sa_type=String(20))


class SpellClass(SQLModel, table=True):
    """Qué clases tienen el conjuro en su lista. PK `(spell_id, class_id)` e índice al revés para filtrar por clase."""

    __tablename__ = "spell_classes"
    __table_args__ = (Index("ix_spell_classes_class_id_spell_id", "class_id", "spell_id"),)

    spell_id: int = Field(sa_column=Column(Integer, ForeignKey("spells.id", ondelete="CASCADE"), primary_key=True))
    # Id de clase en inglés, como en el payload: `druid`.
    class_id: str = Field(sa_type=String(20), primary_key=True)


class Feat(SQLModel, table=True):
    __tablename__ = "feats"

    id: int = Field(sa_column=Column(Integer, primary_key=True, autoincrement=False))
    # `origin`, `general`, `fighting_style` o `epic_boon`.
    category: str = Field(sa_type=String(20))
    names: dict[str, Any] = Field(sa_type=JSONB)
    descriptions: dict[str, Any] = Field(sa_type=JSONB)
    prerequisite: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    source: str = Field(default="srd-5.2", sa_type=String(20))


# ── Lo que sale por la API, ya en un idioma ─────────────────


class SpellSummary(SQLModel):
    id: int
    level: int
    name: str
    school: str


class SpellRead(SpellSummary):
    description: str
    casting_time: str
    range: str
    concentration: bool
    ritual: bool
    material: bool
    classes: list[str]
    source: str


class FeatSummary(SQLModel):
    id: int
    category: str
    name: str


class FeatRead(FeatSummary):
    description: str
    prerequisite: str | None
    source: str
