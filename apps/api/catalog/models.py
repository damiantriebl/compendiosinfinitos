"""Tablas del catálogo: `spells`, `spell_classes`, `feats`, `herbs`, `forge_items` y `monsters`, con la SRD y las
tarjetas de los usuarios.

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

from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator, model_validator
from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Identity,
    Index,
    Integer,
    SmallInteger,
    String,
    Uuid,
    text,
)
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, SQLModel

from characters.models import Locale, utc_now
from embedder import EMBEDDING_DIMENSIONS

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
    # Solo en la Forja: el Orbe del dragón.
    artifact = "artifact"
    varies = "varies"


# El equipo de la hoja se separa por `,`, `;` y salto de línea (`asList` en `packages/rules/src/normalize.ts`): un
# nombre del herbolario con uno de esos se partiría al guardar y perdería el id sin aviso.
GEAR_SEPARATORS = re.compile(r"[,;\r\n]")


def check_gear_name(name: str) -> str:
    """El nombre de algo que va al equipo (herbolario, Forja): sin separadores."""
    if GEAR_SEPARATORS.search(name):
        raise ValueError("El nombre no puede tener comas, punto y coma ni saltos de línea.")
    return name


# ── La Forja (`docs/specs/forge.md`) ────────────────────────


class ForgeCategory(StrEnum):
    """Las pestañas de la Forja, en orden."""

    weapon = "weapon"
    armor = "armor"
    magic = "magic"
    trinket = "trinket"
    gear = "gear"


# Las secciones de cada pestaña, en el orden en que se muestran. Las pociones no están: viven en el herbolario.
FORGE_SECTIONS: dict[ForgeCategory, tuple[str, ...]] = {
    ForgeCategory.weapon: ("simple_melee", "simple_ranged", "martial_melee", "martial_ranged"),
    ForgeCategory.armor: ("light", "medium", "heavy", "shield"),
    ForgeCategory.magic: ("armor", "weapon", "ring", "rod", "scroll", "staff", "wand", "wondrous"),
    ForgeCategory.trinket: ("trinket",),
    ForgeCategory.gear: ("adventuring_gear", "ammunition", "focus", "pack", "tool", "mount", "vehicle", "ship"),
}


class DamageType(StrEnum):
    """Los tipos de daño del glosario (`DAMAGE_TYPES` de `packages/rules/src/tables.ts`)."""

    acid = "acid"
    bludgeoning = "bludgeoning"
    cold = "cold"
    fire = "fire"
    force = "force"
    lightning = "lightning"
    necrotic = "necrotic"
    piercing = "piercing"
    poison = "poison"
    psychic = "psychic"
    radiant = "radiant"
    slashing = "slashing"
    thunder = "thunder"


class WeaponPropertyId(StrEnum):
    """Las propiedades de arma de la SRD 5.2.1. El alcance (Range) va como dato de `ammunition` o `thrown`."""

    ammunition = "ammunition"
    finesse = "finesse"
    heavy = "heavy"
    light = "light"
    loading = "loading"
    reach = "reach"
    thrown = "thrown"
    two_handed = "two_handed"
    versatile = "versatile"


class WeaponMastery(StrEnum):
    """Los dominios de arma (Weapon Mastery). En español, «dominio»: «maestría» ya es expertise."""

    cleave = "cleave"
    graze = "graze"
    nick = "nick"
    push = "push"
    sap = "sap"
    slow = "slow"
    topple = "topple"
    vex = "vex"


class AmmoType(StrEnum):
    arrow = "arrow"
    bolt = "bolt"
    bullet = "bullet"
    needle = "needle"


# «1d8», «2d6» o un número fijo («1», la cerbatana).
DAMAGE_PATTERN = r"^\d{1,2}(d\d{1,3})?$"
# Clave de `WEAPONS` o `ARMOR` en `packages/rules/src/tables.ts`.
RULES_ID_PATTERN = r"^[a-z_]{1,30}$"


class _Stats(BaseModel):
    model_config = ConfigDict(extra="forbid")


class WeaponProperty(_Stats):
    """Una propiedad de arma, con sus datos: `{"id": "ammunition", "range": [80, 320], "ammo": "bolt"}`."""

    id: WeaponPropertyId
    # Alcance normal y largo, en pies. Solo con `ammunition` o `thrown`.
    range: tuple[Annotated[int, Field(ge=1, le=10_000)], Annotated[int, Field(ge=1, le=10_000)]] | None = None
    # Solo con `ammunition`.
    ammo: AmmoType | None = None
    # Daño a dos manos. Solo con `versatile`.
    dice: Annotated[str, StringConstraints(pattern=DAMAGE_PATTERN)] | None = None
    # «A dos manos (salvo a caballo)»: la lanza de caballería. Solo con `two_handed`.
    unless_mounted: bool | None = None

    @model_validator(mode="after")
    def _data_matches_property(self) -> "WeaponProperty":
        p = WeaponPropertyId
        if self.range is not None and self.id not in (p.ammunition, p.thrown):
            raise ValueError("El alcance solo va con munición o arrojadiza.")
        if self.range is not None and self.range[0] > self.range[1]:
            raise ValueError("El alcance normal no puede ser mayor que el largo.")
        if self.id in (p.ammunition, p.thrown) and self.range is None:
            raise ValueError("Munición y arrojadiza llevan alcance.")
        if (self.ammo is not None) != (self.id == p.ammunition):
            raise ValueError("El tipo de munición va solo, y siempre, con munición.")
        if (self.dice is not None) != (self.id == p.versatile):
            raise ValueError("El daño a dos manos va solo, y siempre, con versátil.")
        if self.unless_mounted is not None and self.id != p.two_handed:
            raise ValueError("«Salvo a caballo» solo va con a dos manos.")
        return self


class WeaponStats(_Stats):
    damage: Annotated[str, StringConstraints(pattern=DAMAGE_PATTERN)]
    damage_type: DamageType
    mastery: WeaponMastery | None = None
    properties: list[WeaponProperty] = Field(default_factory=list, max_length=len(WeaponPropertyId))
    rules_id: Annotated[str, StringConstraints(pattern=RULES_ID_PATTERN)] | None = None

    @field_validator("properties")
    @classmethod
    def _unique_properties(cls, properties: list[WeaponProperty]) -> list[WeaponProperty]:
        if len({p.id for p in properties}) != len(properties):
            raise ValueError("Una propiedad repetida.")
        return properties


class ArmorStats(_Stats):
    """El tope de Destreza y los tiempos de ponerse y quitarse salen de la sección (ligera, media, pesada, escudo)."""

    # CA base; en un escudo, el bono.
    ac: int = Field(ge=0, le=30)
    # Fuerza mínima para no perder velocidad.
    strength: int | None = Field(default=None, ge=1, le=30)
    stealth_disadvantage: bool = False
    rules_id: Annotated[str, StringConstraints(pattern=RULES_ID_PATTERN)] | None = None


class NoStats(_Stats):
    """Mágicos, baratijas y objetos no mágicos: lo suyo va en el texto."""


STATS_BY_CATEGORY: dict[ForgeCategory, type[_Stats]] = {
    ForgeCategory.weapon: WeaponStats,
    ForgeCategory.armor: ArmorStats,
    ForgeCategory.magic: NoStats,
    ForgeCategory.trinket: NoStats,
    ForgeCategory.gear: NoStats,
}


def validate_forge_stats(category: ForgeCategory | str, stats: dict[str, Any]) -> dict[str, Any]:
    """`stats` validado con el esquema de su categoría y normalizado (sin nulos). Lanza `ValueError` si no cumple."""
    model = STATS_BY_CATEGORY[ForgeCategory(category)]
    return model.model_validate(stats).model_dump(mode="json", exclude_none=True)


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


class SpellEmbedding(SQLModel, table=True):
    """El vector de un conjuro de la SRD (`catalog/embeddings.py`), para elegir los más cercanos a la historia de un
    personaje.

    Sin índice HNSW: se compara contra los pocos conjuros que ya filtró la clase y el nivel, así que alcanza con
    ordenar esas filas. `content_hash` es el sha256 del texto embebido y `model` permite reembeber si se cambia de
    modelo. Se llena con `pnpm db:embed`.
    """

    __tablename__ = "spell_embeddings"

    spell_id: int = Field(sa_column=Column(Integer, ForeignKey("spells.id", ondelete="CASCADE"), primary_key=True))
    embedding: list[float] = Field(sa_type=Vector(EMBEDDING_DIMENSIONS))
    content_hash: str = Field(sa_type=String(64))
    model: str = Field(sa_type=String(64))
    updated_at: datetime = Field(default_factory=utc_now, sa_type=DateTime(timezone=True))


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


class ForgeItem(SQLModel, table=True):
    """Armas, armaduras, objetos mágicos, baratijas y objetos no mágicos. Se cargan en el equipo, en la tabla de armas y
    en la armadura del personaje como `{ "forge": id }`."""

    __tablename__ = "forge_items"
    __table_args__ = (_card_range_check("forge_items"),)

    id: int | None = Field(default=None, sa_column=_card_id_column())
    owner_id: uuid.UUID | None = Field(default=None, sa_column=_owner_column())
    # Una de `ForgeCategory`: la pestaña.
    category: str = Field(sa_type=String(20))
    # Una de `FORGE_SECTIONS[category]`.
    section: str = Field(sa_type=String(20))
    names: dict[str, Any] = Field(sa_type=JSONB)
    # Las armas y armaduras de la SRD no tienen texto propio.
    descriptions: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    # Solo mágicos: «Any Sword», «Any Medium or Heavy, Except Hide».
    base_item: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    # Solo si requiere sintonización y la limita: «by a Wizard».
    attunement_by: dict[str, Any] | None = Field(default=None, sa_type=JSONB)
    # Precio en piezas de cobre (1 po = 100 pc).
    cost_cp: int | None = None
    # Peso en libras (hay ¼ y 58½).
    weight_lb: float | None = Field(default=None, sa_type=Float)
    # Una de `Rarity`; solo mágicos.
    rarity: str | None = Field(default=None, sa_type=String(20))
    # Requiere sintonización; solo mágicos.
    attunement: bool = False
    # Validado con `STATS_BY_CATEGORY[category]`.
    stats: dict[str, Any] = Field(
        default_factory=dict, sa_column=Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))
    )
    locale: str | None = Field(default=None, sa_type=String(5))
    source: str = Field(default="srd-5.2", sa_type=String(20))
    # Publicada para la comunidad desde esta fecha; `None` es privada. La SRD no se publica: ya la ven todos.
    published_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    updated_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))


class Monster(SQLModel, table=True):
    """Las criaturas del Bestiario: la SRD con ids fijos (`scripts/srd/monster_names.tsv`) y, más adelante, las de los
    usuarios desde `FIRST_CARD_ID`.

    El bloque de estadísticas sale de `payload` (MonsterPayload de `packages/rules/src/monster.ts`, validado contra
    `schemas/monster.schema.json`): decisiones, no números derivados. Las columnas de abajo son copias de lo que se
    filtra y se ordena en SQL; las calcula `catalog.monsters.monster_columns` y nadie las escribe a mano.

    `texts` son las traducciones de la prosa del payload: `{ locale: { source, source_hash, …campos } }`, con la forma
    de `MonsterTexts` (`packages/rules/src/monster-texts.ts`). `applyMonsterTexts` las pone encima del payload campo
    por campo y lo que falta queda en inglés. `source` es el idioma del que se tradujo y `source_hash`, el sha256 de
    esos textos (`scripts/srd/monster_texts.py`): si no coincide con el actual, la traducción quedó vieja.
    """

    __tablename__ = "monsters"
    __table_args__ = (_card_range_check("monsters"),)

    id: int | None = Field(default=None, sa_column=_card_id_column())
    owner_id: uuid.UUID | None = Field(default=None, sa_column=_owner_column())
    names: dict[str, Any] = Field(sa_type=JSONB)
    payload: dict[str, Any] = Field(sa_type=JSONB)
    texts: dict[str, Any] = Field(
        default_factory=dict, sa_column=Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))
    )
    # Copias del payload para filtrar y ordenar. `cr` como en el bloque («1/4»); `cr_value` como número (0.25).
    cr: str = Field(sa_type=String(5))
    cr_value: float = Field(sa_type=Float, index=True)
    # Id de `SIZES`.
    size: str = Field(sa_type=String(1))
    # Id de `CREATURE_TYPES`, o el texto de un tipo homebrew.
    type: str = Field(sa_type=String(40))
    # Id de `ALIGNMENTS`.
    alignment: str = Field(sa_type=String(2))
    ac: int = Field(sa_type=SmallInteger)
    # PG promedio, como en el bloque.
    hp: int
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


class ForgeFavorite(SQLModel, table=True):
    """Igual que `SpellFavorite`, para la Forja."""

    __tablename__ = "forge_favorites"

    user_id: uuid.UUID = Field(sa_column=_favorite_user_column())
    card_id: int = Field(sa_column=_favorite_card_column("forge_items"))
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


class ForgeSummary(SQLModel):
    id: int
    category: str
    section: str
    name: str
    mine: bool
    # Publicada para la comunidad.
    published: bool = False
    # Cuántos usuarios la marcaron con estrella, y si quien pregunta es uno de ellos.
    favorites: int = 0
    favorite: bool = False
    # Lo que la fila del buscador muestra sin abrir la tarjeta («2d6 cortante · 50 po»).
    rarity: str | None = None
    attunement: bool = False
    cost_cp: int | None = None
    weight_lb: float | None = None
    stats: dict[str, Any] = Field(default_factory=dict)


class ForgeRead(ForgeSummary):
    description: str | None
    base_item: str | None
    attunement_by: str | None
    source: str
    locale: Locale | None


class MonsterSummary(SQLModel):
    """Una fila del listado del Bestiario: lo que se ve sin abrir la ficha."""

    id: int
    name: str
    cr: str
    type: str
    # Subtipo («Metallic»), traducido si el lote lo trae.
    tag: str | None
    size: str
    alignment: str
    ac: int
    hp: int
    source: str


class MonsterPage(SQLModel):
    items: list[MonsterSummary]
    # Cuántas cumplen los filtros, en todas las páginas.
    total: int


class MonsterRead(MonsterSummary):
    names: dict[str, str]
    # En inglés, como lo guarda el seed: la web arma la ficha con `@repo/rules`.
    payload: dict[str, Any]
    # Solo `texts[locale]`, o `{}`.
    texts: dict[str, Any]


class SubtypeOption(SQLModel):
    # En inglés, el valor que acepta `?subtipo=` («Metallic»).
    value: str
    # En el idioma pedido («Metálico»).
    label: str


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
        return check_gear_name(name)

    @model_validator(mode="after")
    def _poison_type_only_for_poisons(self) -> "HerbCardIn":
        if self.poison_type is not None and self.category != HerbCategory.poison:
            raise ValueError("El tipo de veneno solo va en un veneno.")
        return self


class ForgeCardIn(SQLModel):
    """Cuerpo de `POST` y `PUT /forja`."""

    name: _text(80)
    category: ForgeCategory
    section: _text(20)
    description: _optional_text(6000) = None
    # Solo mágicos.
    base_item: _optional_text(80) = None
    rarity: Rarity | None = None
    attunement: bool = False
    # Solo con `attunement`.
    attunement_by: _optional_text(80) = None
    cost_cp: int | None = Field(default=None, ge=0, le=100_000_000)
    weight_lb: float | None = Field(default=None, ge=0, le=100_000)
    # Según la categoría (`STATS_BY_CATEGORY`).
    stats: dict[str, Any] = Field(default_factory=dict)
    locale: Locale
    # Publicarla para la comunidad: cualquiera la puede leer y marcar con estrella.
    published: bool = False

    @field_validator("name")
    @classmethod
    def _no_gear_separators(cls, name: str) -> str:
        return check_gear_name(name)

    @field_validator("description", "base_item", "attunement_by")
    @classmethod
    def _blank_is_none(cls, value: str | None) -> str | None:
        return value or None

    @model_validator(mode="after")
    def _fits_its_category(self) -> "ForgeCardIn":
        if self.section not in FORGE_SECTIONS[self.category]:
            raise ValueError(f"La sección «{self.section}» no es de la categoría «{self.category}».")
        self.stats = validate_forge_stats(self.category, self.stats)
        if self.category != ForgeCategory.magic and (self.rarity or self.attunement or self.base_item):
            raise ValueError("Rareza, sintonización y objeto base solo van en un objeto mágico.")
        if self.attunement_by and not self.attunement:
            raise ValueError("«Sintonización por…» solo va si requiere sintonización.")
        return self
