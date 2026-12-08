/**
 * La Forja (`docs/specs/forge.md`): tipos de lo que manda y recibe `/forja`, las categorías (pestañas) y secciones, y
 * la ruta de cada pestaña. Sin nada de servidor: lo importan las Server Actions y los Client Components.
 *
 * Las listas coinciden con `ForgeCategory`, `FORGE_SECTIONS`, `WeaponPropertyId`, `WeaponMastery`, `AmmoType`,
 * `DamageType` y `Rarity` de `apps/api/catalog/models.py`, en el mismo orden.
 */
import type { Locale } from "@repo/i18n";
import type { ForgeArmorStats, ForgeWeaponStats } from "@repo/rules";

/** Las pestañas, en orden. */
export const FORGE_CATEGORIES = ["weapon", "armor", "magic", "trinket", "gear"] as const;
export type ForgeCategory = (typeof FORGE_CATEGORIES)[number];

/** Las secciones de cada pestaña, en el orden en que se muestran. Las pociones viven en el herbolario. */
export const FORGE_SECTIONS = {
  weapon: ["simple_melee", "simple_ranged", "martial_melee", "martial_ranged"],
  armor: ["light", "medium", "heavy", "shield"],
  magic: ["armor", "weapon", "ring", "rod", "scroll", "staff", "wand", "wondrous"],
  trinket: ["trinket"],
  gear: ["adventuring_gear", "ammunition", "focus", "pack", "tool", "mount", "vehicle", "ship"],
} as const satisfies Record<ForgeCategory, readonly string[]>;
export type ForgeSection = (typeof FORGE_SECTIONS)[ForgeCategory][number];

/** Ruta canónica de cada pestaña (`href(locale, path)` la traduce: `/es/forja/armaduras`). */
export const FORGE_TAB_PATH = {
  weapon: "/forge",
  armor: "/forge/armor",
  magic: "/forge/magic-items",
  trinket: "/forge/trinkets",
  gear: "/forge/gear",
} as const satisfies Record<ForgeCategory, string>;
export type ForgeTabPath = (typeof FORGE_TAB_PATH)[ForgeCategory];

export const isForgeCategory = (value: unknown): value is ForgeCategory =>
  typeof value === "string" && (FORGE_CATEGORIES as readonly string[]).includes(value);

/** La pestaña de una categoría; una desconocida (dato viejo o ajeno) cae en la primera. */
export const forgeTabPath = (category: string): ForgeTabPath =>
  FORGE_TAB_PATH[isForgeCategory(category) ? category : "weapon"];

export const WEAPON_PROPERTY_IDS = [
  "ammunition",
  "finesse",
  "heavy",
  "light",
  "loading",
  "reach",
  "thrown",
  "two_handed",
  "versatile",
] as const;
export type WeaponPropertyId = (typeof WEAPON_PROPERTY_IDS)[number];

export const WEAPON_MASTERIES = ["cleave", "graze", "nick", "push", "sap", "slow", "topple", "vex"] as const;
export type WeaponMastery = (typeof WEAPON_MASTERIES)[number];

export const AMMO_TYPES = ["arrow", "bolt", "bullet", "needle"] as const;
export type AmmoType = (typeof AMMO_TYPES)[number];

export const DAMAGE_TYPE_IDS = [
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
] as const;
export type DamageTypeId = (typeof DAMAGE_TYPE_IDS)[number];

/** Las rarezas de un objeto mágico, en orden; `artifact` solo existe en la Forja. */
export const FORGE_RARITIES = ["common", "uncommon", "rare", "very_rare", "legendary", "artifact", "varies"] as const;
export type ForgeRarity = (typeof FORGE_RARITIES)[number];

/** «1d8», «2d6» o un número fijo («1»): `DAMAGE_PATTERN` de la API. */
export const DAMAGE_PATTERN = /^\d{1,2}(d\d{1,3})?$/;

/** Largos y topes: los mismos que valida `ForgeCardIn`. */
export const FORGE_LIMITS = {
  name: 80,
  description: 6000,
  baseItem: 80,
  attunementBy: 80,
  /** 1.000.000 po. */
  costCp: 100_000_000,
  weightLb: 100_000,
} as const;

export type { ForgeArmorStats, ForgeWeaponStats };
/** `stats` según la categoría: arma, armadura, o vacío. */
export type ForgeStats = ForgeWeaponStats | ForgeArmorStats | Record<string, never>;

/** `ForgeSummary` de la API: un resultado de la búsqueda. */
export interface ForgeSummary {
  id: number;
  category: string;
  section: string;
  name: string;
  mine: boolean;
  published: boolean;
  favorites: number;
  favorite: boolean;
  rarity: string | null;
  attunement: boolean;
  cost_cp: number | null;
  weight_lb: number | null;
  stats: ForgeStats;
}

/** `ForgeRead` de la API. */
export interface ForgeCard extends ForgeSummary {
  description: string | null;
  base_item: string | null;
  attunement_by: string | null;
  source: string;
  locale: Locale | null;
}

/** Lo que se escribe en una tarjeta de la Forja (el cuerpo de `POST`/`PUT /forja`, sin `locale`). */
export interface ForgeCardInput {
  name: string;
  category: ForgeCategory;
  section: ForgeSection;
  description: string | null;
  base_item: string | null;
  rarity: ForgeRarity | null;
  attunement: boolean;
  attunement_by: string | null;
  cost_cp: number | null;
  weight_lb: number | null;
  stats: ForgeStats;
  /** Publicada para la comunidad. */
  published: boolean;
}

/* ------------------------------------------------------------------ unidades */

/**
 * Los idiomas que muestran kilos y metros, como la SRD 5.1 en español (1 lb = 0,5 kg; 5 pies = 1,5 m). El resto, libras
 * y pies. Los datos se guardan siempre en libras, pies y piezas de cobre (`docs/specs/forge.md`, decisión 10).
 */
export const USES_METRIC: Record<Locale, boolean> = { es: true, en: false, pt: true };

/** Un peso en libras, en las unidades del idioma: kg (la mitad) o lb. */
export const weightIn = (lb: number, metric: boolean) => (metric ? lb / 2 : lb);
/** Lo contrario de `weightIn`: lo escrito en kg o lb, en libras. */
export const weightToLb = (value: number, metric: boolean) => (metric ? value * 2 : value);

/** Una distancia en pies, en las unidades del idioma: metros (5 pies = 1,5 m, sin decimales sueltos) o pies. */
export const distanceIn = (ft: number, metric: boolean) => (metric ? Math.round(ft * 3) / 10 : ft);
/** Lo contrario de `distanceIn`, redondeado a pies enteros (la API guarda el alcance en pies enteros). */
export const distanceToFt = (value: number, metric: boolean) => Math.round(metric ? (value * 10) / 3 : value);

/** Las monedas de un precio, de la más alta a la más baja. El electro y el platino no se usan en las tablas. */
export const COINS = ["gp", "sp", "cp"] as const;
export type Coin = (typeof COINS)[number];
/** Lo que vale cada moneda en piezas de cobre. */
export const COIN_CP: Record<Coin, number> = { gp: 100, sp: 10, cp: 1 };

/** Un precio en la moneda más alta que da un número entero: 5000 pc son 50 po; 5 pc, 5 pc; 150 pc, 15 pp. */
export function splitCost(cp: number): { amount: number; coin: Coin } {
  const coin = COINS.find((c) => cp % COIN_CP[c] === 0) ?? "cp";
  return { amount: cp / COIN_CP[coin], coin };
}

/** Si `stats` es el de un arma: el de una armadura o el vacío no tienen `damage`. */
export const isWeaponStats = (stats: ForgeStats): stats is ForgeWeaponStats => "damage" in stats && typeof stats.damage === "string";
/** Si `stats` es el de una armadura (o un escudo). */
export const isArmorStats = (stats: ForgeStats): stats is ForgeArmorStats => "ac" in stats && typeof stats.ac === "number";
