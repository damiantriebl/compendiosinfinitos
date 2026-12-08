/**
 * Tarjetas de conjuros, dotes, del herbolario y de la Forja (`docs/specs/user-cards.md`, `docs/specs/herbarium.md`,
 * `docs/specs/forge.md`): tipos de lo que manda y recibe la API (`/conjuros`, `/dotes`, `/herbolario`, `/forja`) y su
 * conversión a lo que usa la hoja. Sin nada de servidor: lo importan las Server Actions y los Client Components. Lo
 * propio de la Forja (categorías, secciones, `stats`) está en `forge.ts`.
 */
import type { CatalogHit, CatalogInfo } from "@repo/character-sheet";
import type { Locale } from "@repo/i18n";
import type { FeatInfo, ForgeInfo, HerbInfo, SpellInfo } from "@repo/rules";
import type { ForgeCard, ForgeCardInput, ForgeSummary } from "./forge";

/**
 * Los tipos de tarjeta. Sumar uno acá hace que TypeScript marque cada lugar que lo tiene que conocer: `CardTypes`,
 * los registros por tipo (`CARD_API`, `CARD_FORMS`, `KIND_ROUTES`…) y los `switch` que terminan en `unknownKind`.
 */
export const CARD_KINDS = ["spell", "feat", "herb", "forge"] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** Rama imposible de un `switch` por tipo: si TypeScript marca la llamada, falta el `case` de un tipo nuevo. */
export function unknownKind(value: never): never {
  throw new Error(`Unknown card kind: ${JSON.stringify(value)}`);
}

/** Coinciden con `SpellSchool`, `FeatCategory` y `SpellcastingClass` de `apps/api/catalog/models.py`. */
export const SPELL_SCHOOLS = [
  "abjuration",
  "conjuration",
  "divination",
  "enchantment",
  "evocation",
  "illusion",
  "necromancy",
  "transmutation",
] as const;
export type SpellSchool = (typeof SPELL_SCHOOLS)[number];

export const FEAT_CATEGORIES = ["origin", "general", "fighting_style", "epic_boon"] as const;
export type FeatCategory = (typeof FEAT_CATEGORIES)[number];

/** Coinciden con `HerbCategory`, `PoisonType` y `Rarity` de `apps/api/catalog/models.py`, en el orden de las secciones. */
export const HERB_CATEGORIES = ["poison", "potion", "ointment", "herb", "root", "plasm"] as const;
export type HerbCategory = (typeof HERB_CATEGORIES)[number];

export const POISON_TYPES = ["contact", "ingested", "inhaled", "injury"] as const;
export type PoisonType = (typeof POISON_TYPES)[number];

export const RARITIES = ["common", "uncommon", "rare", "very_rare", "legendary", "varies"] as const;
export type Rarity = (typeof RARITIES)[number];

/**
 * El equipo de la hoja se separa por `,`, `;` y salto de línea: un nombre del herbolario con uno de esos se partiría
 * al guardar. La API lo rechaza igual (`GEAR_SEPARATORS` de `apps/api/catalog/models.py`).
 */
export const GEAR_SEPARATORS = /[,;\r\n]/;

export const SPELLCASTING_CLASSES = ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"] as const;
export type SpellcastingClass = (typeof SPELLCASTING_CLASSES)[number];

/** Largos máximos: los mismos que valida la API (`SpellCardIn`, `FeatCardIn`). */
export const CARD_LIMITS = {
  name: 80,
  castingTime: 40,
  range: 40,
  duration: 40,
  materialText: 200,
  spellDescription: 4000,
  higherLevels: 1000,
  prerequisite: 200,
  featDescription: 2000,
  herbDescription: 4000,
  /** Precio en po: el mismo tope que `HerbCardIn.cost_gp`. */
  costGp: 1_000_000,
} as const;

/** Lo que se escribe en la tarjeta de un conjuro (el cuerpo de `POST`/`PUT /conjuros`, sin `locale`). */
export interface SpellCardInput {
  name: string;
  level: number;
  school: SpellSchool;
  casting_time: string;
  range: string;
  duration: string;
  verbal: boolean;
  somatic: boolean;
  material: boolean;
  material_text: string | null;
  concentration: boolean;
  ritual: boolean;
  description: string;
  higher_levels: string | null;
  classes: SpellcastingClass[];
  /** Publicada para la comunidad. */
  published: boolean;
}

export interface FeatCardInput {
  name: string;
  category: FeatCategory;
  prerequisite: string | null;
  repeatable: boolean;
  description: string;
  published: boolean;
}

export interface HerbCardInput {
  name: string;
  category: HerbCategory;
  cost_gp: number | null;
  rarity: Rarity | null;
  /** Solo en un veneno. */
  poison_type: PoisonType | null;
  description: string;
  published: boolean;
}

/** `SpellRead` de la API. Los campos que la SRD todavía no trae vienen en `null`. */
export interface SpellCard {
  id: number;
  level: number;
  name: string;
  school: string;
  mine: boolean;
  description: string;
  casting_time: string;
  range: string;
  duration: string | null;
  verbal: boolean | null;
  somatic: boolean | null;
  concentration: boolean;
  ritual: boolean;
  material: boolean;
  material_text: string | null;
  higher_levels: string | null;
  classes: string[];
  source: string;
  locale: Locale | null;
  /** Publicada para la comunidad: cualquiera la lee y le pone estrella. */
  published: boolean;
  /** Cuántos usuarios la marcaron con estrella, y si el que pregunta es uno de ellos. */
  favorites: number;
  favorite: boolean;
}

/** `FeatRead` de la API. */
export interface FeatCard {
  id: number;
  category: string;
  name: string;
  mine: boolean;
  description: string;
  prerequisite: string | null;
  repeatable: boolean;
  source: string;
  locale: Locale | null;
  /** Publicada para la comunidad: cualquiera la lee y le pone estrella. */
  published: boolean;
  /** Cuántos usuarios la marcaron con estrella, y si el que pregunta es uno de ellos. */
  favorites: number;
  favorite: boolean;
}

/** `HerbRead` de la API. */
export interface HerbCard {
  id: number;
  category: string;
  name: string;
  mine: boolean;
  description: string;
  cost_gp: number | null;
  rarity: string | null;
  poison_type: string | null;
  source: string;
  locale: Locale | null;
  published: boolean;
  favorites: number;
  favorite: boolean;
}

/** Lo que tiene todo resultado de la búsqueda, sea del tipo que sea. */
interface SummaryBase {
  id: number;
  name: string;
  mine: boolean;
  published: boolean;
  favorites: number;
  favorite: boolean;
}

/** `SpellSummary` de la API: un resultado de la búsqueda. */
export interface SpellSummary extends SummaryBase {
  level: number;
  school: string;
}

/** `FeatSummary` de la API. */
export interface FeatSummary extends SummaryBase {
  category: string;
}

/** `HerbSummary` de la API. */
export interface HerbSummary extends SummaryBase {
  category: string;
}

/**
 * Lo que manda y recibe la API de cada tipo: la tarjeta leída, lo que se escribe y un resultado de la búsqueda. Si
 * un tipo de `CARD_KINDS` no tiene entrada acá, `CardTypes` no compila.
 */
interface CardTypeMap {
  spell: { card: SpellCard; input: SpellCardInput; summary: SpellSummary };
  feat: { card: FeatCard; input: FeatCardInput; summary: FeatSummary };
  herb: { card: HerbCard; input: HerbCardInput; summary: HerbSummary };
  forge: { card: ForgeCard; input: ForgeCardInput; summary: ForgeSummary };
}
export type CardTypes = { [K in CardKind]: CardTypeMap[K] };

export type CardOf<K extends CardKind> = CardTypes[K]["card"];
export type CardInputOf<K extends CardKind> = CardTypes[K]["input"];
export type CardSummaryOf<K extends CardKind> = CardTypes[K]["summary"];

/** Cualquier tarjeta leída. */
export type AnyCard = CardOf<CardKind>;

/**
 * Un resultado de la búsqueda, de cualquier tipo. Una dote, una entrada del herbolario y un objeto de la Forja tienen
 * `category`: los distingue el tipo que se pidió (`toHit(kind, …)`), no la forma.
 */
export type CardSummary = CardSummaryOf<CardKind>;

/** De dónde salen los conjuros de la lista (`?origen=` de la API): todo lo que se puede leer, o una parte. */
export const CARD_ORIGINS = ["todos", "srd", "comunidad", "favoritos", "mios"] as const;
export type CardOrigin = (typeof CARD_ORIGINS)[number];

/** Cómo muestra el buscador de la hoja un resultado de cada tipo. */
const HIT: { [K in CardKind]: (summary: CardSummaryOf<K>) => CatalogHit } = {
  spell: (s) => ({ id: s.id, name: s.name, level: s.level, school: s.school, mine: s.mine }),
  feat: (s) => ({ id: s.id, name: s.name, category: s.category, mine: s.mine }),
  herb: (s) => ({ id: s.id, name: s.name, category: s.category, mine: s.mine }),
  // La sección y la rareza dejan que la hoja filtre (solo armas, solo armaduras) y muestre el resultado.
  forge: (s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    section: s.section,
    ...(s.rarity ? { rarity: s.rarity } : {}),
    mine: s.mine,
  }),
};

/** Un resultado de la API de `kind` como lo muestra el buscador de la hoja. */
export const toHit = <K extends CardKind>(kind: K, summary: CardSummaryOf<K>): CatalogHit => HIT[kind](summary);

/** Lo que va a la fila de la hoja. Igual que `spell_info` de `apps/api/catalog/lookup.py` (`notes` = duración). */
export function spellInfo(card: SpellCard): SpellInfo {
  return {
    name: card.name,
    lvl: card.level,
    time: card.casting_time,
    range: card.range,
    conc: card.concentration,
    ritual: card.ritual,
    mat: card.material,
    notes: card.duration ?? "",
  };
}

/** Los saltos de línea pasan a un espacio. Igual que `one_line` de `apps/api/catalog/lookup.py`. */
export const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ").trim();

/**
 * Igual que `feat_info` de `apps/api/catalog/lookup.py`. La hoja guarda una dote por línea («Nombre: descripción»): un
 * párrafo la partiría en varias, así que la descripción va en una sola línea.
 */
export const featInfo = (card: FeatCard): FeatInfo => ({ name: card.name, desc: oneLine(card.description) });

/** Igual que `herb_info` de `apps/api/catalog/lookup.py`: en el equipo solo va el nombre. */
export const herbInfo = (card: HerbCard): HerbInfo => ({ name: card.name });

/**
 * Igual que `forge_info` de `apps/api/catalog/lookup.py`: el nombre para el equipo, y la categoría, la sección y los
 * `stats` con los que las reglas calculan el ataque de un arma o la CA de una armadura.
 */
export const forgeInfo = (card: ForgeCard): ForgeInfo => ({
  name: card.name,
  category: card.category,
  section: card.section,
  stats: card.stats,
});

/** Lo que va a la hoja de cada tipo. */
const INFO: { [K in CardKind]: (card: CardOf<K>) => CatalogInfo } = {
  spell: spellInfo,
  feat: featInfo,
  herb: herbInfo,
  forge: forgeInfo,
};

/** Lo que va a la hoja para una tarjeta de `kind`. */
export const cardInfo = <K extends CardKind>(kind: K, card: CardOf<K>): CatalogInfo => INFO[kind](card);

/** Ruta de la API de cada tipo. */
export const CARD_API: Record<CardKind, string> = { spell: "/conjuros", feat: "/dotes", herb: "/herbolario", forge: "/forja" };

/** Si `value` es un tipo de tarjeta: los Server Actions reciben lo que manda el cliente, sin garantías. */
export const isCardKind = (value: unknown): value is CardKind => (CARD_KINDS as readonly unknown[]).includes(value);

/**
 * Valor de `?editar=` que abre una tarjeta en Arcana: `spell-1000003`. Lleva el tipo porque un conjuro y una dote
 * pueden tener el mismo número (y una entrada del herbolario o un objeto de la Forja también: `forge-3012`).
 */
export const cardParam = (kind: CardKind, id: number) => `${kind}-${id}`;

/** `spell-21`, `feat-3`…: un tipo de `CARD_KINDS` (son palabras sin signos), un guion y el id. */
const CARD_PARAM = new RegExp(`^(${CARD_KINDS.join("|")})-(\\d{1,10})$`);

export function parseCardParam(value: string | undefined): { kind: CardKind; id: number } | undefined {
  const match = value ? CARD_PARAM.exec(value) : null;
  if (!match) return undefined;
  const id = Number(match[2]);
  return Number.isSafeInteger(id) && id > 0 ? { kind: match[1] as CardKind, id } : undefined;
}
