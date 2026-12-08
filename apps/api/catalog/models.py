"""Tablas del catálogo: `spells`, `spell_classes`, `feats` y `herbs`, con la SRD y las tarjetas de los usuarios.

- **SRD:** ids **fijos** por debajo de `FIRST_CARD_ID`. Vienen del archivo de datos (`seeds/*.json`) y no se reusan,
  así un payload guardado (`spells: [3, 18]`) apunta al mismo conjuro en `dev`, `test` y `main`. `owner_id` vacío.
- **Tarjetas** (`docs/specs/user-cards.md`): tienen dueño (`owner_id`) y toman el id de una secuencia que arranca en
  `FIRST_CARD_ID`. Un `CHECK` impide que los dos rangos se mezclen.

Los textos van por idioma en JSONB (`{ "es": …, "en": …, "pt": … }`); `localized` elige uno con fallback a `en`. Una
tarjeta tiene una sola clave (el idioma en que se escribió) y se ve igual desde las tres rutas.
"""

import re
import uuid
from datetime import datetime
from enum import StrEnum
from typing import Annotated, Any

from pydantic import StringConstraints, field_validator, model_validator
from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Identity, Index, Integer, SmallInteger, String, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, SQLModel

from characters.models import Locale

FALLBACK_LOCALE = Locale.en
# Primer id de las tarjetas de usuario. La SRD completa (cerca de 340 conjuros) queda muy por debajo.
FIRST_CARD_ID = 1_000_000
# `source` de una tarjeta; la SRD usa `srd-5.2`.
CARD_SOURCE = "homebrew"


def localized(texts: dict[str, str] | None, locale: Locale) -> str | None:
    """El texto en `locale`; si falta esa traducción, en inglés; si tampoco, el primero que haya."""
    if not texts:
        return None
    return texts.get(locale) or texts.get(FALLBACK_LOCALE) or next(iter(texts.values()), None)


def _card_range_check(table: str) -> CheckConstraint:
    return CheckConstraint(f"(owner_id IS NULL) = (id < {FIRST_CARD_ID})", name=f"ck_{table}_owner_matches_id_range")


def _card_id_column() -> Column:
    # `BY DEFAULT`: la SRD inserta su id fijo; una tarjeta lo deja vacío y lo pone la secuencia.
    return Column(Integer, Identity(always=False, start=FIRST_CARD_ID), primary_key=True)


def _owner_column() -> Column:
    return Column(Uuid, ForeignKey("accounts.user_id", ondelete="CASCADE"), index=True, nullable=True)


class SpellSchool(StrEnum):
    abjuration = "abjuration"
    conjuration = "conjuration"
    divination = "divination"
    enchantment = "enchantment"
    evocation = "evocation"
    illusion = "illusion"
    necromancy = "necromancy"
    transmutation = "transmutation"


class FeatCategory(StrEnum):
    origin = "origin"
    general = "general"
    fighting_style = "fighting_style"
    epic_boon = "epic_boon"


class HerbCategory(StrEnum):
    """Secciones del herbolario, en el orden en que se muestran. Las tres últimas solo tienen tarjetas de usuarios."""

    poison = "poison"
    potion = "potion"
    ointment = "ointment"
    herb = "herb"
    root = "root"
    plasm = "plasm"


class PoisonType(StrEnum):
    contact = "contact"
    ingested = "ingested"
    inhaled = "inhaled"
    injury = "injury"


class Rarity(StrEnum):
    common = "common"
    uncommon = "uncommon"
    rare = "rare"
    very_rare = "very_rare"
    legendary = "legendary"
    varies = "varies"


# El equipo de la hoja se separa por `,`, `;` y salto de línea (`asList` en `packages/rules/src/normalize.ts`): un
# nombre del herbolario con uno de esos se partiría al guardar y perdería el id sin aviso.
GEAR_SEPARATORS = re.compile(r"[,;\r\n]")


class SpellcastingClass(StrEnum):
    """Clases con lista de conjuros en la SRD 5.2 (ids en inglés, como en el payload)."""

    bard = "bard"
    cleric = "cleric"
    druid = "druid"
    paladin = "paladin"
    ranger = "ranger"
    sorcerer = "sorcerer"
    warlock = "warlock"
    wizard = "wizard"


class Spell(SQLModel, table=True):
    __tablename__ = "spells"
    __table_args__ = (_card_range_check("spells"),)

    id: int | None = Field(default=None, sa_column=_card_id_column())
    owner_id: uuid.UUID | None = Field(default=None, sa_column=_owner_column())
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
    # Lo que sigue puede faltar (la SRD 5.2.1 lo trae, pero una fila vieja quizá no): `None` es "no cargado", no `false`.
    duration: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    material_text: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    higher_levels: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    verbal: bool | None = None
    somatic: bool | None = None
    # Idioma en que se escribió la tarjeta. `None` en la SRD, que trae los tres.
    locale: str | None = Field(default=None, sa_type=String(5))
    source: str = Field(default="srd-5.2", sa_type=String(20))
    # Publicada para la comunidad desde esta fecha; `None` es privada. La SRD no se publica: ya la ven todos.
    published_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    updated_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))


class SpellClass(SQLModel, table=True):
    """Qué clases tienen el conjuro en su lista. PK `(spell_id, class_id)` e índice al revés para filtrar por clase."""

    __tablename__ = "spell_classes"
    __table_args__ = (Index("ix_spell_classes_class_id_spell_id", "class_id", "spell_id"),)

    spell_id: int = Field(sa_column=Column(Integer, ForeignKey("spells.id", ondelete="CASCADE"), primary_key=True))
    # Id de clase en inglés, como en el payload: `druid`.
    class_id: str = Field(sa_type=String(20), primary_key=True)


class Feat(SQLModel, table=True):
    __tablename__ = "feats"
    __table_args__ = (_card_range_check("feats"),)

    id: int | None = Field(default=None, sa_column=_card_id_column())
    owner_id: uuid.UUID | None = Field(default=None, sa_column=_owner_column())
    # `origin`, `general`, `fighting_style` o `epic_boon`.
    category: str = Field(sa_type=String(20))
    names: dict[str, Any] = Field(sa_type=JSONB)
    descriptions: dict[str, Any] = Field(sa_type=JSONB)
    prerequisite: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    repeatable: bool = False
    locale: str | None = Field(default=None, sa_type=String(5))
    source: str = Field(default="srd-5.2", sa_type=String(20))
    # Publicada para la comunidad desde esta fecha; `None` es privada. La SRD no se publica: ya la ven todos.
    published_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    updated_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))


class Herb(SQLModel, table=True):
    """Venenos, pociones, ungüentos, hierbas, raíces y plasmas. Se cargan en el equipo como `{ "herb": id }`."""

    __tablename__ = "herbs"
    __table_args__ = (_card_range_check("herbs"),)

    id: int | None = Field(default=None, sa_column=_card_id_column())
    owner_id: uuid.UUID | None = Field(default=None, sa_column=_owner_column())
    # Una de `HerbCategory`.
    category: str = Field(sa_type=String(20))
    names: dict[str, Any] = Field(sa_type=JSONB)
    descriptions: dict[str, Any] = Field(sa_type=JSONB)
    # Precio de una dosis en po, si la fuente lo da.
    cost_gp: int | None = None
    # Una de `Rarity`; solo objetos mágicos.
    rarity: str | None = Field(default=None, sa_type=String(20))
    # Una de `PoisonType`; solo venenos.
    poison_type: str | None = Field(default=None, sa_type=String(20))
    locale: str | None = Field(default=None, sa_type=String(5))
    source: str = Field(default="srd-5.2", sa_type=String(20))
    # Publicada para la comunidad desde esta fecha; `None` es privada. La SRD no se publica: ya la ven todos.
    published_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    updated_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))


def _favorite_user_column() -> Column:
    return Column(Uuid, ForeignKey("accounts.user_id", ondelete="CASCADE"), primary_key=True)


def _favorite_card_column(table: str) -> Column:
    # Índice propio para contar los favoritos de una tarjeta; la PK empieza por el usuario.
    return Column(Integer, ForeignKey(f"{table}.id", ondelete="CASCADE"), primary_key=True, index=True)


class SpellFavorite(SQLModel, table=True):
    """Los conjuros que un usuario marcó con estrella: de la SRD, propios o publicados por otros."""

    __tablename__ = "spell_favorites"

    user_id: uuid.UUID = Field(sa_column=_favorite_user_column())
    card_id: int = Field(sa_column=_favorite_card_column("spells"))
    created_at: datetime = Field(sa_type=DateTime(timezone=True))


class FeatFavorite(SQLModel, table=True):
    """Igual que `SpellFavorite`, para las dotes."""

    __tablename__ = "feat_favorites"

    user_id: uuid.UUID = Field(sa_column=_favorite_user_column())
    card_id: int = Field(sa_column=_favorite_card_column("feats"))
    created_at: datetime = Field(sa_type=DateTime(timezone=True))


class HerbFavorite(SQLModel, table=True):
    """Igual que `SpellFavorite`, para el herbolario."""

    __tablename__ = "herb_favorites"

    user_id: uuid.UUID = Field(sa_column=_favorite_user_column())
    card_id: int = Field(sa_column=_favorite_card_column("herbs"))
    created_at: datetime = Field(sa_type=DateTime(timezone=True))


# ── Lo que sale por la API, ya en un idioma ─────────────────


class SpellSummary(SQLModel):
    id: int
    level: int
    name: str
    school: str
    # Es una tarjeta de quien pregunta (y no de la SRD).
    mine: bool
    # Publicada para la comunidad.
    published: bool = False
    # Cuántos usuarios la marcaron con estrella, y si quien pregunta es uno de ellos.
    favorites: int = 0
    favorite: bool = False


class SpellRead(SpellSummary):
    description: str
    casting_time: str
    range: str
    duration: str | None
    verbal: bool | None
    somatic: bool | None
    concentration: bool
    ritual: bool
    material: bool
    material_text: str | None
    higher_levels: str | None
    classes: list[str]
    source: str
    locale: Locale | None


class FeatSummary(SQLModel):
    id: int
    category: str
    name: str
    mine: bool
    # Publicada para la comunidad.
    published: bool = False
    # Cuántos usuarios la marcaron con estrella, y si quien pregunta es uno de ellos.
    favorites: int = 0
    favorite: bool = False


class FeatRead(FeatSummary):
    description: str
    prerequisite: str | None
    repeatable: bool
    source: str
    locale: Locale | None


class HerbSummary(SQLModel):
    id: int
    category: str
    name: str
    mine: bool
    # Publicada para la comunidad.
    published: bool = False
    # Cuántos usuarios la marcaron con estrella, y si quien pregunta es uno de ellos.
    favorites: int = 0
    favorite: bool = False


class HerbRead(HerbSummary):
    description: str
    cost_gp: int | None
    rarity: str | None
    poison_type: str | None
    source: str
    locale: Locale | None


# ── Lo que entra: una tarjeta, en un solo idioma ────────────
# Los largos acompañan los recortes de `packages/rules/src/refs.ts` (nombre 80, tiempo y alcance 40, descripción de
# dote 2000): lo que la hoja muestra de una tarjeta nunca se corta.


def _text(max_length: int) -> Any:
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)]


def _optional_text(max_length: int) -> Any:
    return Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)] | None


class SpellCardIn(SQLModel):
    """Cuerpo de `POST` y `PUT /conjuros`."""

    name: _text(80)
    level: int = Field(ge=0, le=9)
    school: SpellSchool
    casting_time: _text(40)
    range: _text(40)
    duration: _text(40)
    verbal: bool = False
    somatic: bool = False
    material: bool = False
    material_text: _optional_text(200) = None
    concentration: bool = False
    ritual: bool = False
    description: _text(4000)
    higher_levels: _optional_text(1000) = None
    classes: list[SpellcastingClass] = Field(default_factory=list, max_length=len(SpellcastingClass))
    locale: Locale
    # Publicarla para la comunidad: cualquiera la puede leer y marcar con estrella.
    published: bool = False

    @field_validator("classes")
    @classmethod
    def _unique_classes(cls, classes: list[SpellcastingClass]) -> list[SpellcastingClass]:
        return list(dict.fromkeys(classes))


class FeatCardIn(SQLModel):
    """Cuerpo de `POST` y `PUT /dotes`."""

    name: _text(80)
    category: FeatCategory
    prerequisite: _optional_text(200) = None
    repeatable: bool = False
    description: _text(2000)
    locale: Locale
    # Publicarla para la comunidad: cualquiera la puede leer y marcar con estrella.
    published: bool = False



class HerbCardIn(SQLModel):
    """Cuerpo de `POST` y `PUT /herbolario`."""

    name: _text(80)
    category: HerbCategory
    cost_gp: int | None = Field(default=None, ge=0, le=1_000_000)
    rarity: Rarity | None = None
    poison_type: PoisonType | None = None
    description: _text(4000)
    locale: Locale
    # Publicarla para la comunidad: cualquiera la puede leer y marcar con estrella.
    published: bool = False

    @field_validator("name")
    @classmethod
    def _no_gear_separators(cls, name: str) -> str:
        if GEAR_SEPARATORS.search(name):
            raise ValueError("El nombre no puede tener comas, punto y coma ni saltos de línea.")
        return name

    @model_validator(mode="after")
    def _poison_type_only_for_poisons(self) -> "HerbCardIn":
        if self.poison_type is not None and self.category != HerbCategory.poison:
            raise ValueError("El tipo de veneno solo va en un veneno.")
        return self
