import { DEFAULT_LOCALE, type Locale, type Localized } from "@repo/i18n";
import { Creature, type CreatureBase, type CreaturePayload } from "./creature";
import { distanceUnit, distanceValue, formatDistance } from "./format";
import { SENSES } from "./monster";
import { asAbilityMethod, type AbilityMethod } from "./scoring";
import { asInt, asList, asObject, asText, findId, readAbility, readAlignment, readDice, withSign } from "./normalize";
import {
  displayName, idByName, idsOf, nameKey, readFeatRefs, readForgeRef, readGearRefs, readSheetCardRefs, readSheetRefs,
  readSpellRefs, readTraits, refKind, refMatchesName, sameName, sheetCardRefs, spellRowId, traitFromLine, traitsAsText,
  unresolvedName, type CardKind, type CardRef, type Catalog, type FeatInfo, type FeatRef, type ForgeArmorStats,
  type ForgeInfo, type ForgeRef, type ForgeWeaponStats, type GearRef, type SpellInfo, type SpellRef, type TraitPayload,
} from "./refs";
import {
  ABILITIES, ABILITY_INFO, ALIGNMENTS, ARMOR, ARMOR_TYPES, BACKGROUNDS, CLASSES, DAMAGE_TYPES, GENERIC_CLASS, GENERIC_SPECIES,
  HIT_DICE, SIZES, SKILLS, SKILL_LIST, SPECIES, SUBCLASSES, WEAPONS, WEAPON_CATEGORIES, WEAPON_PROPERTIES, sameInAllLocales,
  type Ability, type Alignment, type ArmorId, type ArmorType, type ClassData, type ClassId, type DamageType, type HitDie,
  type SpeciesData, type WeaponCategory, type WeaponData, type WeaponId, type WeaponProperty,
} from "./tables";

export type SheetValuesRecord = Record<string, string | boolean>;

/** Opciones de `toSheetValues`: el catálogo resuelve los ids; `locale` es el idioma del texto (por defecto `es`). */
export interface SheetValuesOptions { catalog?: Catalog; locale?: Locale }

/** Marca de truco en la columna de nivel de conjuros: T (truco), C (cantrip), T (truque). */
export const CANTRIP_MARK: Localized = { es: "T", en: "C", pt: "T" };

export const COINS = ["cp", "sp", "ep", "gp", "pp"] as const;
export type Coin = (typeof COINS)[number];

/** Arma fuera de tabla (improvisada, homebrew). */
export interface CustomWeaponPayload { name: string; dice: string; dmg: DamageType; props?: WeaponProperty[] }

/**
 * Una clase dentro de una lista (multiclase, o una sola clase homebrew con sus datos).
 * `hd`, `saves` y `cast` solo valen para una clase homebrew: dado de golpe, salvaciones (hasta 2) y atributo de
 * lanzamiento. Sin ellos, una homebrew usa d8 y no tiene salvaciones.
 */
export interface ClassEntry { id: string; lvl: number; sub?: string; hd?: number; saves?: string[]; cast?: string }

/** Datos propios de una clase homebrew. */
export interface HomebrewClass { hitDie: HitDie; saves: Ability[]; spellcasting?: Ability }

/**
 * Clave de la hoja con los datos de las clases homebrew, en JSON y por nombre:
 * `{ "Artificiero": { "hd": 8, "saves": ["INT", "CON"], "cast": "INT" } }`. Clase, nivel y subclase siguen
 * saliendo de los campos visibles; esto solo agrega lo que la hoja no tiene dónde mostrar.
 */
export const SHEET_CLASS_DATA_KEY = "extra.class_data";

/**
 * Claves de la hoja con a qué id de la base apunta cada conjuro y cada dote, en JSON: `{ "<fila>": id }` para los
 * conjuros y `{ "<nombre>": id }` para las dotes. Así una tarjeta del usuario que se llama igual que una de la SRD no
 * se confunde con ella al guardar (`docs/specs/user-cards.md`). Si se cambia el nombre de la fila, la referencia deja
 * de valer y la fila vuelve a homebrew.
 */
export const SHEET_SPELL_REFS_KEY = "extra.spell_refs";
export const SHEET_FEAT_REFS_KEY = "extra.feat_refs";
/**
 * Como `SHEET_FEAT_REFS_KEY`, para el equipo, con el tipo: `{ "<nombre>": { "forge": 7 } }`. Un número pelado
 * (`{ "<nombre>": 7 }`, el formato de antes de la Forja) es del herbolario, y una lista guarda varias referencias con
 * el mismo nombre en el orden en que aparecen (`readSheetCardRefs`).
 */
export const SHEET_GEAR_REFS_KEY = "extra.gear_refs";
/** Como `SHEET_SPELL_REFS_KEY`, para la tabla de armas: `{ "<fila>": { "forge": 1019 } }` (`docs/specs/forge.md`). */
export const SHEET_WEAPON_REFS_KEY = "extra.weapon_refs";
/** La armadura puesta: un id de `ARMOR` (`chain_mail`) o la referencia a la Forja en JSON (`{"forge":2010}`). */
export const SHEET_ARMOR_KEY = "extra.armor";
/**
 * El nombre de la armadura en el idioma de la hoja, solo para mostrar: la hoja no conoce las tablas ni el catálogo.
 * Al guardar no se lee (vale `SHEET_ARMOR_KEY`).
 */
export const SHEET_ARMOR_NAME_KEY = "extra.armor_name";
/** El rombo «Escudo» bajo la CA (`SHIELD_KEY` de la hoja). */
export const SHEET_SHIELD_KEY = "extra.shield";
/** Género (`male`, `female`, `nonbinary`): no está en la hoja impresa, pero lo usa el retrato. */
export const SHEET_GENDER_KEY = "extra.gender";
/** Descripción en inglés para el retrato, con `{gender}`, `{species}` y `{class}`. Viaja sin mostrarse. */
export const SHEET_PORTRAIT_KEY = "extra.portrait";
/** Cómo se generaron las puntuaciones (`ABILITY_METHODS`): con `points`, la web ofrece el editor de compra de puntos. */
export const SHEET_SCORING_KEY = "extra.scoring";
export const GENDERS = ["male", "female", "nonbinary"] as const;
export type Gender = (typeof GENDERS)[number];

/** Un género conocido, o `undefined`: un valor inventado no rompe la ficha. */
function asGender(raw: unknown): Gender | undefined {
  return GENDERS.find((g) => g === raw);
}

/** Las notas de un arma sin datos para el ataque (de la Forja, sin catálogo o que no es un arma). */
const NO_ATTACK: Localized = { es: "sin ataque calculado", en: "no computed attack", pt: "sem ataque calculado" };

/** Lo que importa de una armadura para la CA: el tipo (el tope de Destreza) y la CA base. */
export interface ArmorData { type: ArmorType; ac: number }

/** «forja #7» en los tres idiomas: el nombre de un arma de la Forja hasta que el catálogo da el suyo. */
const unresolvedNames = (ref: CardRef): Localized =>
  ({ es: unresolvedName(ref, "es"), en: unresolvedName(ref, "en"), pt: unresolvedName(ref, "pt") });

/**
 * Un arma de la Forja en la forma de `WEAPONS` (`docs/specs/forge.md`, «Armas»): la sección da la categoría para la
 * competencia (`simple_*`, `martial_*`) y si es a distancia (`*_ranged` suma `ranged`: ataca con DES), y las
 * propiedades pasan a las de `WEAPON_PROPERTIES`. `undefined` si no es un arma o le faltan el daño o su tipo.
 */
export function forgeWeaponData(info: ForgeInfo | undefined): WeaponData | undefined {
  if (!info || info.category !== "weapon" || !info.stats || !("damage" in info.stats)) return undefined;
  const stats = info.stats as ForgeWeaponStats;
  const damageType = findId(DAMAGE_TYPES, stats.damage_type);
  if (!damageType || typeof stats.damage !== "string" || !/^\d+(d\d+)?$/.test(stats.damage)) return undefined;
  const section = info.section ?? "";
  const own = (stats.properties ?? []).flatMap((p) => (p.id in WEAPON_PROPERTIES ? [p.id as WeaponProperty] : []));
  const properties: WeaponProperty[] = [...new Set<WeaponProperty>(section.endsWith("_ranged") ? ["ranged", ...own] : own)];
  const category: WeaponCategory = section.startsWith("martial") ? "martial" : "simple";
  return { name: sameInAllLocales(info.name), category, die: stats.damage, damageType, properties };
}

/** Una armadura de la Forja: la sección es el tipo y `stats.ac` la CA base. Un escudo o un mágico no son armadura acá. */
export function forgeArmorData(info: ForgeInfo | undefined): ArmorData | undefined {
  if (!info || info.category !== "armor" || !(ARMOR_TYPES as readonly string[]).includes(info.section ?? "")) return undefined;
  const ac = (info.stats as Partial<ForgeArmorStats> | undefined)?.ac;
  return typeof ac === "number" && Number.isFinite(ac) ? { type: info.section as ArmorType, ac } : undefined;
}

/** Un alcance en pies (`[80, 320]`) en el idioma: «24/96 m» o «80/320 ft» (5 pies = 1,5 m, como la SRD 5.1). */
function rangeText([normal, long]: readonly [number, number], locale: Locale): string {
  const value = (feet: number) => distanceValue(Math.round(feet * 3) / 10, locale);
  return `${value(normal)}/${value(long)} ${distanceUnit(locale)}`;
}

/** Las propiedades de un arma de la Forja para las notas: «munición (24/96 m), recarga, a dos manos». */
function forgeWeaponNotes(stats: ForgeWeaponStats, locale: Locale): string {
  return (stats.properties ?? [])
    .flatMap((p) => {
      const property = WEAPON_PROPERTIES[p.id as WeaponProperty] as { name: Localized } | undefined;
      if (!property) return [];
      const detail = p.range ? rangeText(p.range, locale) : p.dice;
      return [detail ? `${property.name[locale]} (${detail})` : property.name[locale]];
    })
    .join(", ");
}

/** Un JSON de la hoja, o `undefined` si está roto. */
function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export interface CharacterPayload extends CreaturePayload {
  name: string;
  /** Especie: id de la tabla; si no está, se conserva el texto. */
  species: string;
  bg?: string;
  /**
   * Clase 2024, "civilian" o una homebrew por su nombre (con `lvl` y `sub` en la raíz), o multiclase:
   * `[{ id, lvl, sub? }, …]`.
   * En multiclase el orden importa (la primera es la clase inicial) y se ignoran `lvl` y `sub` de la raíz.
   */
  cls: string | ClassEntry[];
  sub?: string;
  lvl?: number;
  /** Armas por id de tabla, propias, o de la Forja (`{ forge: id }`). */
  weapons?: (string | CustomWeaponPayload | ForgeRef)[];
  /** Id de `ARMOR`, o `{ forge: id }` para una armadura de la Forja. */
  armor?: string | ForgeRef;
  shield?: boolean;
  tools?: string[];
  langs?: string[];
  /** Texto, o `{ herb: id }` / `{ forge: id }` para una entrada del herbolario o un objeto de la Forja. */
  gear?: GearRef[];
  /** Rasgos propios (de clase, de oficio…). Los de especie los pone la tabla. */
  traits?: TraitPayload[];
  /** Dotes: id de la base, o `{ name, desc? }` si es homebrew. */
  feats?: FeatRef[];
  /** Conjuros y trucos: id de la base, o los datos mínimos si es homebrew. */
  spells?: SpellRef[];
  gender?: Gender;
  /** Cómo se generaron las puntuaciones. Lo pone el código (el generador o la hoja), nunca el modelo. */
  scoring?: AbilityMethod;
  look?: string;
  /** Descripción en inglés para el retrato, con `{gender}`, `{species}` y `{class}`: el backend las resuelve. */
  portrait?: string;
  /** Historia y personalidad (Markdown). Con historia larga es un resumen y la completa va en `chronicle`. */
  story?: string;
  /** Historia completa (Markdown), en la hoja 3. */
  chronicle?: string;
  /** Tesoro tirado en las tablas (`loot.ts`), ya escrito en el idioma del pedido. Va en la hoja 3. */
  items?: string[];
  potions?: string[];
  scrolls?: string[];
  align?: Alignment;
  coins?: Partial<Record<Coin, number>>;
}

/**
 * Clase con su nivel, ya normalizada. `id` es de `CLASSES`, o el nombre tal cual si es homebrew (y entonces puede
 * traer `homebrew`). `subclass` es de `SUBCLASSES`, o el texto tal cual.
 */
export interface ClassLevel { id: string; level: number; subclass?: string; homebrew?: HomebrewClass }

/**
 * `id` solo en las de tabla y `forge` en las de la Forja; las propias sin datos son solo un nombre (sin ataque
 * calculado). `name` está en los tres idiomas; en las propias es el mismo texto en todos, y en las de la Forja es
 * «forja #7» hasta que el catálogo da el nombre (`weaponName`). Los datos de una de la Forja salen del catálogo
 * (`weaponData`): sin catálogo no hay `data`.
 */
export interface ResolvedWeapon { id?: WeaponId; forge?: number; name: Localized; data?: WeaponData; custom: boolean }

/** La armadura: un id de `ARMOR` o una armadura de la Forja. */
export type ArmorRef = ArmorId | ForgeRef;

interface CharacterData extends CreatureBase {
  name: string;
  species: string;
  background?: string;
  classes: ClassLevel[];
  weapons: ResolvedWeapon[];
  armor?: ArmorRef;
  shield: boolean;
  tools: string[];
  languages: string[];
  equipment: GearRef[];
  traits: TraitPayload[];
  feats: FeatRef[];
  spells: SpellRef[];
  gender?: Gender;
  scoring?: AbilityMethod;
  appearance?: string;
  portrait?: string;
  backstory?: string;
  chronicle?: string;
  magicItems: string[];
  potions: string[];
  scrolls: string[];
  alignment?: Alignment;
  coins: Record<Coin, number>;
}

const WEAPON_ROWS = 6;
const SPELL_ROWS = 30;
const MAX_LEVEL = 20;
/** En la hoja, subclase vacía de una clase dentro de una multiclase. */
const NO_SUBCLASS = "—";
/** Largo máximo del nombre de una clase homebrew. */
const MAX_CLASS_NAME = 40;
/** Largo máximo de la historia completa de la hoja 3. */
const MAX_CHRONICLE = 12_000;

/**
 * Clase de la tabla por id o nombre (en cualquier idioma); si no está, el texto tal cual (homebrew). Avisa de la
 * homebrew solo si no trae datos propios (`withData`): entonces queda con los genéricos.
 */
function classIdOf(raw: unknown, field: string, warnings: string[], withData = false): string | undefined {
  const id = findId(CLASSES, raw);
  if (id) return id;
  const homebrew = asText(raw, MAX_CLASS_NAME);
  if (homebrew && !withData) warnings.push(`${field}: «${homebrew}» no está en la tabla; se usa como homebrew (d8, sin salvaciones).`);
  return homebrew;
}

/** Datos de una clase: los de la tabla, o los genéricos con su nombre (y sus datos propios, si los tiene) si es homebrew. */
export function classDataOf(id: string, homebrew?: HomebrewClass): ClassData {
  const table = CLASSES[id as ClassId];
  if (table) return table;
  const own = homebrew && { hitDie: homebrew.hitDie, saves: homebrew.saves, spellcasting: homebrew.spellcasting };
  return { ...GENERIC_CLASS, name: sameInAllLocales(id), ...own };
}

/** Subclase de la tabla por id o nombre (en cualquier idioma); si no está, el texto tal cual (homebrew). */
function subclassIdOf(raw: unknown, locale?: Locale): string | undefined {
  return findId(SUBCLASSES, raw, locale) ?? asText(raw, 40);
}

/**
 * Lee `hd`, `saves` y `cast` de una entrada de `cls`. Solo valen en una clase homebrew: en una de tabla se ignoran,
 * con aviso. Sin ninguno de los tres, devuelve `undefined` (homebrew genérica: d8, sin salvaciones).
 */
function readHomebrew(e: Partial<Record<keyof ClassEntry, unknown>>, id: string, field: string, warnings: string[]): HomebrewClass | undefined {
  if (e.hd == null && e.saves == null && e.cast == null) return undefined;
  if (id in CLASSES) {
    warnings.push(`${field}: ${id} es de la tabla; se ignoran hd, saves y cast.`);
    return undefined;
  }
  const hd = Number(e.hd);
  const hitDie = (HIT_DICE as readonly number[]).includes(hd) ? (hd as HitDie) : 8;
  if (e.hd != null && hitDie !== hd) warnings.push(`${field}.hd: «${String(e.hd)}» no es d6, d8, d10 ni d12; queda d8.`);
  const saves = [...new Set(asList(e.saves).flatMap((a) => readAbility(a) ?? []))];
  if (saves.length > 2) warnings.push(`${field}.saves: más de 2; quedan las 2 primeras.`);
  const spellcasting = readAbility(e.cast);
  if (e.cast != null && !spellcasting) warnings.push(`${field}.cast: «${String(e.cast)}» no es un atributo; se ignora.`);
  return { hitDie, saves: saves.slice(0, 2), ...(spellcasting ? { spellcasting } : {}) };
}

/** Lee el JSON de `SHEET_CLASS_DATA_KEY`. Si no es un objeto válido, no hay datos. */
function readSheetClassData(raw: string | undefined): Record<string, Partial<Record<keyof ClassEntry, unknown>>> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, Partial<Record<keyof ClassEntry, unknown>>>) : {};
  } catch {
    return {};
  }
}

/** Una clase en la forma de `ClassEntry` (para el JSON y para la hoja). */
function classEntry(c: ClassLevel): ClassEntry {
  return {
    id: c.id, lvl: c.level,
    ...(c.subclass ? { sub: c.subclass } : {}),
    ...(c.homebrew ? { hd: c.homebrew.hitDie, saves: [...c.homebrew.saves], ...(c.homebrew.spellcasting ? { cast: c.homebrew.spellcasting } : {}) } : {}),
  };
}

/**
 * El arma propia de una fila de la hoja: el dado y el tipo de daño salen de la columna de daño, que escribe
 * `toSheetValues` como «1d4+2 perforante» (el modificador se ignora: se recalcula), y las propiedades, de las notas.
 * `undefined` si el daño no se puede leer.
 */
function customWeaponFromRow(name: string, damage: string | undefined, notes: string | undefined, locale: Locale): CustomWeaponPayload | undefined {
  const m = /^\s*(\d{1,2}\s*d\s*\d{1,3})\s*(?:[+\-−]\s*\d+)?\s+(.+?)\s*$/i.exec(damage ?? "");
  const dmg = m && findId(DAMAGE_TYPES, m[2], locale);
  if (!m || !dmg) return undefined;
  // «munición (30/120 m)»: el dato entre paréntesis (alcance, dado de versátil) no es parte del nombre.
  const props = (notes ?? "").split(",").flatMap((p) => findId(WEAPON_PROPERTIES, p.replace(/\(.*\)/, "").trim(), locale) ?? []);
  return { name, dice: m[1]!.replace(/\s+/g, ""), dmg, ...(props.length ? { props } : {}) };
}

export class Character extends Creature {
  readonly name: string;
  /** Id de `SPECIES`, o el texto tal cual si la especie no está en la tabla. */
  readonly species: string;
  readonly background?: string;
  /** Al menos una. La primera es la clase inicial. */
  readonly classes: readonly ClassLevel[];
  readonly weapons: readonly ResolvedWeapon[];
  /** Id de `ARMOR`, o `{ forge: id }`: su CA sale del catálogo (`armorClass`). */
  readonly armor?: ArmorRef;
  readonly shield: boolean;
  readonly tools: readonly string[];
  readonly languages: readonly string[];
  readonly equipment: readonly GearRef[];
  readonly traits: readonly TraitPayload[];
  /** Id de la base o dote en línea. */
  readonly feats: readonly FeatRef[];
  /** Id de la base o conjuro en línea. */
  readonly spells: readonly SpellRef[];
  readonly gender?: Gender;
  /** Cómo se generaron las puntuaciones (`ABILITY_METHODS`). */
  readonly scoring?: AbilityMethod;
  readonly appearance?: string;
  readonly portrait?: string;
  readonly backstory?: string;
  /** Historia completa (Markdown) de la hoja 3. */
  readonly chronicle?: string;
  /** Tesoro de la hoja 3: objetos mágicos, pociones y pergaminos. */
  readonly magicItems: readonly string[];
  readonly potions: readonly string[];
  readonly scrolls: readonly string[];
  readonly alignment?: Alignment;
  readonly coins: Readonly<Record<Coin, number>>;

  private constructor(d: CharacterData, warnings: string[]) {
    super(d, warnings);
    this.name = d.name;
    this.species = d.species;
    this.background = d.background;
    this.classes = d.classes.map((c) => Object.freeze({ ...c }));
    this.weapons = d.weapons;
    this.armor = d.armor;
    this.shield = d.shield;
    this.tools = d.tools;
    this.languages = d.languages;
    this.equipment = d.equipment;
    this.traits = d.traits;
    this.feats = d.feats;
    this.spells = d.spells;
    this.gender = d.gender;
    this.scoring = d.scoring;
    this.appearance = d.appearance;
    this.portrait = d.portrait;
    this.backstory = d.backstory;
    this.chronicle = d.chronicle;
    this.magicItems = d.magicItems;
    this.potions = d.potions;
    this.scrolls = d.scrolls;
    this.alignment = d.alignment;
    this.coins = d.coins;
  }

  // ── Entrada ─────────────────────────────────────────────

  /**
   * Normaliza el JSON del modelo/API. Tolera ids, nombres en cualquiera de los tres idiomas, tildes y
   * mayúsculas; corrige y avisa (los avisos, en español).
   */
  static fromPayload(raw: unknown): Character {
    const o = asObject(raw);
    const warnings: string[] = [];
    const base = Creature.readBase(o, warnings);

    const name = asText(o.name, 80) ?? "Sin nombre";
    if (!asText(o.name)) warnings.push("name: falta el nombre.");

    const speciesId = findId(SPECIES, o.species);
    const species = speciesId ?? asText(o.species, 40) ?? "human";
    if (!speciesId) warnings.push(`species: «${species}» no está en la tabla; se usan tamaño M y 9 m.`);

    const classes = Character.readClasses(o, warnings);

    // Un id de `ARMOR` (o su nombre), o `{ forge: id }`: la CA de esa la da el catálogo.
    const armor: ArmorRef | undefined = readForgeRef(o.armor) ?? findId(ARMOR, o.armor);
    if (o.armor != null && !armor) {
      const shown = typeof o.armor === "string" ? o.armor : JSON.stringify(o.armor);
      warnings.push(`armor: «${shown}» no está en la tabla ni es de la Forja; se ignora.`);
    }

    const weapons = (Array.isArray(o.weapons) ? o.weapons : asList(o.weapons)).flatMap((x): ResolvedWeapon[] => {
      if (typeof x === "string") {
        const id = findId(WEAPONS, x);
        if (id) return [{ id, name: WEAPONS[id].name, data: WEAPONS[id], custom: false }];
        warnings.push(`weapons: «${x}» fuera de tabla; va sin ataque calculado.`);
        return [{ name: sameInAllLocales(x.trim()), custom: true }];
      }
      if (x && typeof x === "object" && "forge" in x) {
        // Los datos del ataque salen del catálogo al mostrarla (`weaponData`); acá solo queda la referencia.
        const ref = readForgeRef(x);
        if (ref) return [{ forge: ref.forge, name: unresolvedNames(ref), custom: false }];
        warnings.push("weapons: referencia a la Forja sin id válido; se descarta.");
        return [];
      }
      if (x && typeof x === "object") {
        const p = x as Partial<Record<keyof CustomWeaponPayload, unknown>>;
        // 80, como el nombre de una tarjeta de la Forja: al borrarla, el arma queda como propia con ese nombre.
        const weaponName = asText(p.name, 80);
        const damageType = findId(DAMAGE_TYPES, p.dmg);
        if (weaponName && readDice(p.dice) && damageType) {
          const properties = asList(p.props).flatMap((prop) => findId(WEAPON_PROPERTIES, prop) ?? []);
          const localizedName = sameInAllLocales(weaponName);
          return [{ name: localizedName, custom: true, data: { name: localizedName, category: "simple", die: p.dice as string, damageType, properties } }];
        }
        warnings.push("weapons: arma propia incompleta (name, dice, dmg); se descarta.");
      }
      return [];
    });

    const rawCoins = o.coins && typeof o.coins === "object" ? (o.coins as Record<string, unknown>) : {};
    const coins = Object.fromEntries(
      COINS.map((c) => [c, asInt(rawCoins[c], 0, 1_000_000, 0, `coins.${c}`, warnings)]),
    ) as Record<Coin, number>;

    return new Character(
      {
        ...base,
        name,
        species,
        background: findId(BACKGROUNDS, o.bg) ?? asText(o.bg, 40),
        classes,
        weapons,
        armor,
        shield: o.shield === true,
        tools: asList(o.tools),
        languages: asList(o.langs),
        equipment: readGearRefs(o.gear, warnings),
        traits: readTraits(o.traits, "traits", warnings),
        feats: readFeatRefs(o.feats, warnings),
        spells: readSpellRefs(o.spells, warnings),
        gender: asGender(o.gender),
        scoring: asAbilityMethod(o.scoring),
        appearance: asText(o.look),
        portrait: asText(o.portrait),
        backstory: asText(o.story),
        // La historia larga pasa holgada los 2000 caracteres de un texto común.
        chronicle: asText(o.chronicle, MAX_CHRONICLE),
        magicItems: asList(o.items),
        potions: asList(o.potions),
        scrolls: asList(o.scrolls),
        alignment: readAlignment(o.align),
        coins,
      },
      warnings,
    );
  }

  /**
   * `cls` simple (string + `lvl`/`sub` de la raíz) o multiclase (array de `{ id, lvl, sub? }` o de strings).
   * Una clase fuera de tabla se conserva por su nombre (homebrew). Descarta las vacías o que no son texto, suma
   * niveles de ids repetidos y acota el total a 1–20, siempre con aviso.
   */
  private static readClasses(o: Record<string, unknown>, warnings: string[]): ClassLevel[] {
    const rootSub = subclassIdOf(o.sub);
    const single = (id: string): ClassLevel[] =>
      [{ id, level: asInt(o.lvl, 1, MAX_LEVEL, 1, "lvl", warnings), subclass: rootSub }];

    if (!Array.isArray(o.cls)) {
      const id = classIdOf(o.cls, "cls", warnings);
      if (!id && o.cls != null) warnings.push(`cls: «${String(o.cls)}» no es una clase válida; se usa Civil.`);
      return single(id ?? "civilian");
    }

    const out: ClassLevel[] = [];
    o.cls.forEach((item: unknown, i) => {
      let rawId: unknown = item;
      let level = 1;
      let subclass: string | undefined;
      let entry: Partial<Record<keyof ClassEntry, unknown>> = {};
      if (typeof item === "string") {
        warnings.push(`cls[${i}]: «${item}» sin nivel; queda en 1.`);
      } else if (item && typeof item === "object") {
        entry = item as Partial<Record<keyof ClassEntry, unknown>>;
        rawId = entry.id;
        level = asInt(entry.lvl, 1, MAX_LEVEL, 1, `cls[${i}].lvl`, warnings);
        subclass = subclassIdOf(entry.sub);
      }
      const withData = entry.hd != null || entry.saves != null || entry.cast != null;
      const id = classIdOf(rawId, `cls[${i}]`, warnings, withData);
      if (!id) {
        warnings.push(`cls[${i}]: «${String(rawId)}» no es una clase válida; se descarta.`);
        return;
      }
      const homebrew = readHomebrew(entry, id, `cls[${i}]`, warnings);
      const previous = out.find((c) => c.id === id);
      if (previous) {
        warnings.push(`cls[${i}]: ${id} repetida; se suman los niveles.`);
        previous.level += level;
        previous.subclass ??= subclass;
        previous.homebrew ??= homebrew;
        return;
      }
      out.push({ id, level, subclass, ...(homebrew ? { homebrew } : {}) });
    });

    if (!out.length) {
      warnings.push("cls: ninguna clase válida; se usa Civil.");
      return single("civilian");
    }

    const total = out.reduce((s, c) => s + c.level, 0);
    if (o.lvl != null && Number(o.lvl) !== total) {
      warnings.push(`lvl: ${String(o.lvl)} no coincide con la suma de niveles de cls (${total}); se ignora.`);
    }
    if (rootSub && !out.some((c) => c.subclass === rootSub)) {
      warnings.push(`sub: «${rootSub}» se ignora con cls en forma de lista; va dentro de cada clase.`);
    }
    // Se recorta desde la última clase agregada, sin bajar ninguna de nivel 1.
    let excess = total - MAX_LEVEL;
    if (excess > 0) {
      warnings.push(`cls: nivel total ${total} fuera de rango; queda en ${MAX_LEVEL}.`);
      for (let i = out.length - 1; i >= 0 && excess > 0; i--) {
        const c = out[i]!;
        const cut = Math.min(excess, c.level - 1);
        c.level -= cut;
        excess -= cut;
      }
    }
    return out;
  }

  /**
   * Reconstruye el personaje desde la hoja (p. ej. después de que el usuario la editó) para mandarlo compacto.
   * La maestría no tiene casilla: se deduce si el valor escrito es mod + 2×competencia.
   * La clase se lee como "Guerrero 3 / Mago 2"; sin números, es una sola clase con el nivel del campo `level`.
   * `locale` es el idioma en que está escrita la hoja: clases, especie, armas y alineamiento se buscan primero
   * en ese idioma (y después en los otros dos) y viajan como ids.
   * `catalog` es el mismo que se usó en `toSheetValues`: un conjuro, una dote, un arma o un elemento del equipo cuyo
   * nombre esté ahí vuelve a ser su id (y sus otras columnas salen de la base); lo demás viaja en línea, como homebrew.
   * La armadura y el escudo salen de `SHEET_ARMOR_KEY` y `SHEET_SHIELD_KEY`.
   */
  static fromSheetValues(v: SheetValuesRecord, locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): Character {
    const s = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : undefined);
    const abilities = Object.fromEntries(ABILITIES.map((a) => [a, Number(s(`${a.toLowerCase()}.score`) ?? 10)]));
    const level = Number(s("level") ?? 1) || 1;
    const pb = 2 + Math.floor((level - 1) / 4);
    const prof: string[] = [];
    const expertise: string[] = [];
    for (const skill of SKILL_LIST) {
      const { ability, key } = SKILLS[skill];
      const k = `${ability.toLowerCase()}.${key}`;
      if (v[`${k}_prof`] !== true) continue;
      prof.push(skill);
      if (Number(s(k)) === Creature.modifier(abilities[ability] ?? 10) + 2 * pb) expertise.push(skill);
    }
    // Las salvaciones tildadas viajan todas: las de la clase se descartan solas al comparar en `toJSON`.
    const saves = ABILITIES.filter((a) => v[`${a.toLowerCase()}.save_prof`] === true);
    const lines = (k: string) => (s(k) ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    // Primero, a qué id apunta la fila (si el nombre sigue siendo ese); si no, el nombre en el catálogo.
    const spellId = idByName(catalog.spells);
    const spellRefs = readSheetRefs(s(SHEET_SPELL_REFS_KEY));
    const spells: SpellRef[] = [];
    for (let i = 1; i <= SPELL_ROWS; i++) {
      const row = `cantrips_and_spells.${i}`;
      const spellName = s(`${row}.name`);
      if (!spellName) continue;
      const id = spellRowId(catalog.spells, spellRefs[String(i)], spellName, spellId);
      if (id !== undefined) {
        spells.push(id);
        continue;
      }
      spells.push({
        name: spellName, lvl: Number(s(`${row}.level`) ?? 0) || 0,
        time: s(`${row}.casting_time`), range: s(`${row}.range`), notes: s(`${row}.notes`),
        conc: v[`${row}.concentration`] === true, ritual: v[`${row}.ritual`] === true, mat: v[`${row}.material`] === true,
      });
    }

    const splitSlash = (text: string | undefined) => (text ?? "").split("/").map((p) => p.trim()).filter(Boolean);
    const parsed = splitSlash(s("class")).map((part) => {
      const m = /^(.*?)\s+(\d+)$/.exec(part);
      return m ? { name: m[1]!, lvl: Number(m[2]) } : { name: part, lvl: undefined };
    });
    const subclasses = splitSlash(s("subclass")).map((p) => (p === NO_SUBCLASS ? undefined : subclassIdOf(p, locale)));
    // Lo que no está en la tabla viaja tal cual: `fromPayload` lo conserva como clase homebrew, con los datos
    // propios que haya en `SHEET_CLASS_DATA_KEY` (dado de golpe, salvaciones, lanzamiento).
    const classData = readSheetClassData(s(SHEET_CLASS_DATA_KEY));
    const classId = (name: string) => findId(CLASSES, name, locale) ?? name;
    const entries: ClassEntry[] = parsed.map((p, i) => {
      const id = classId(p.name);
      const own = id in CLASSES ? undefined : classData[p.name];
      return {
        id, lvl: p.lvl ?? (parsed.length > 1 ? 1 : level),
        ...(subclasses[i] ? { sub: subclasses[i] } : {}),
        ...(own ? { hd: own.hd as number, saves: own.saves as string[], cast: own.cast as string } : {}),
      };
    });
    // Con una sola clase sin datos propios, la forma simple; si no, la lista (que lleva hd, saves y cast).
    const classFields = entries.length > 1 || entries.some((e) => e.hd != null || e.saves != null || e.cast != null)
      ? { cls: entries }
      : { cls: entries[0]?.id, lvl: entries[0]?.lvl ?? level, sub: s("subclass") && subclassIdOf(s("subclass"), locale) };

    // Armas, por fila: la referencia de la fila si el nombre sigue siendo el suyo; si no, `WEAPONS` por nombre; si no,
    // un arma de la Forja con ese nombre exacto (`docs/specs/forge.md`, «Armas»). Una fuera de tabla se rearma con lo
    // que la hoja muestra en su fila: el daño («1d4+2 perforante») y las propiedades en notas. Como texto suelto, la
    // API la rechazaría (el esquema pide el arma entera); solo queda como texto si la fila no trae un daño legible.
    const weaponRefs = readSheetCardRefs(s(SHEET_WEAPON_REFS_KEY));
    const forgeWeaponId = idByName(Object.fromEntries(Object.entries(catalog.forge ?? {}).filter(([, f]) => f.category === "weapon")));
    const weapons = Array.from({ length: WEAPON_ROWS }, (_, i) => i + 1).flatMap((row): (string | CustomWeaponPayload | ForgeRef)[] => {
      const key = `weapons_and_cantrips.${row}`;
      const weaponName = s(`${key}.name`)?.trim();
      if (!weaponName) return [];
      const ref = weaponRefs[String(row)]?.find((r): r is ForgeRef => refKind(r) === "forge");
      if (ref && refMatchesName(catalog, ref, weaponName)) return [{ forge: ref.forge }];
      const id = findId(WEAPONS, weaponName, locale);
      if (id) return [id];
      const forge = forgeWeaponId(weaponName);
      if (forge !== undefined) return [{ forge }];
      return [customWeaponFromRow(weaponName, s(`${key}.damage_type`), s(`${key}.notes`), locale) ?? weaponName];
    });
    // La armadura: un id de `ARMOR` o la referencia en JSON. `fromPayload` avisa si no es ninguna de las dos.
    const armorText = s(SHEET_ARMOR_KEY)?.trim();
    const armor = armorText ? (armorText.startsWith("{") ? (parseJson(armorText) ?? armorText) : armorText) : undefined;
    const species = s("species");
    const split = (k: string) => asList(s(k));
    const featByName = idByName(catalog.feats);
    const featRefs = readSheetRefs(s(SHEET_FEAT_REFS_KEY));
    const featId = (name: string) => {
      const ref = featRefs[name];
      return (ref !== undefined && sameName(catalog.feats?.[ref]?.name, name) ? ref : undefined) ?? featByName(name);
    };
    // Equipo: la referencia elegida si el nombre sigue siendo el suyo (o el «forja #7» que se mostró porque no estaba en
    // el catálogo); si no, el nombre exacto en `catalog.herbs` y después en `catalog.forge`. Lo demás, texto:
    // «Poción de curación ×2» no es un id. Con el mismo nombre repetido (una «Cuerda» de cada tabla), cada aparición
    // toma la referencia que le toca en `gear_refs`; por eso acá el texto no se deduplica (lo hace `readGearRefs`).
    const herbByName = idByName(catalog.herbs);
    const forgeByName = idByName(catalog.forge);
    const gearRefs = new Map<string, CardRef[]>();
    for (const [name, refs] of Object.entries(readSheetCardRefs(s(SHEET_GEAR_REFS_KEY)))) {
      gearRefs.set(nameKey(name), [...(gearRefs.get(nameKey(name)) ?? []), ...refs]);
    }
    const seenNames = new Map<string, number>();
    const gearItem = (name: string): GearRef => {
      const key = nameKey(name);
      const n = seenNames.get(key) ?? 0;
      seenNames.set(key, n + 1);
      const ref = gearRefs.get(key)?.[n];
      if (ref && refMatchesName(catalog, ref, name)) return ref;
      const herb = herbByName(name);
      if (herb !== undefined) return { herb };
      const forge = forgeByName(name);
      return forge === undefined ? name : { forge };
    };
    const gear = (s("equipment") ?? "").split(/[,;\n]/).map((t) => t.trim()).filter(Boolean).map(gearItem);
    return Character.fromPayload({
      name: s("name"), species: (species && findId(SPECIES, species, locale)) ?? species, bg: (s("background") && findId(BACKGROUNDS, s("background"), locale)) ?? s("background"), ...classFields,
      abilities, prof, expertise, saves, weapons, armor, shield: v[SHEET_SHIELD_KEY] === true,
      tools: split("tools"), langs: split("languages"),
      gear, traits: lines("class_features_col1").map(traitFromLine),
      feats: lines("feats").map(traitFromLine).map((f): FeatRef => featId(f.name) ?? f), spells,
      gender: s(SHEET_GENDER_KEY), scoring: s(SHEET_SCORING_KEY), portrait: s(SHEET_PORTRAIT_KEY),
      look: s("appearance"), story: s("backstory_personality"), chronicle: s("chronicle"),
      items: lines("magic_items"), potions: lines("potions"), scrolls: lines("scrolls"),
      align: readAlignment(s("alignment"), locale),
      coins: Object.fromEntries(COINS.map((c) => [c, Number(s(c) ?? 0)])),
    } satisfies Partial<Record<keyof CharacterPayload, unknown>>);
    // Nota: conjuros y dotes vuelven como id solo si están en `catalog`; sin él, vuelven como datos en línea. Las
    // referencias del equipo, las armas y la armadura vuelven igual aunque no estén (por sus claves `extra.*`).
  }

  // ── Reglas (todo lo calculado) ─────────────────────────────

  /** Id de la clase inicial: de `CLASSES`, o el nombre tal cual si es homebrew. */
  get classId(): string {
    return this.classes[0]!.id;
  }

  /** Datos de la clase inicial. */
  get classData(): ClassData {
    return classDataOf(this.classId, this.classes[0]!.homebrew);
  }

  /** Nivel total (suma de todas las clases). */
  get level(): number {
    return this.classes.reduce((s, c) => s + c.level, 0);
  }

  get isMulticlass(): boolean {
    return this.classes.length > 1;
  }

  get speciesData(): SpeciesData {
    return SPECIES[this.species as keyof typeof SPECIES] ?? { ...GENERIC_SPECIES, name: sameInAllLocales(this.species) };
  }

  get proficiencyBonus(): number {
    return 2 + Math.floor((this.level - 1) / 4);
  }

  /** Las de la clase inicial (en multiclase no se suman) más las que vengan en `saves` (dotes). */
  get saveProficiencies(): ReadonlySet<Ability> {
    return new Set<Ability>([...this.classData.saves, ...this.extraSaves]);
  }

  /**
   * Primer nivel de la clase inicial: dado máximo + CON. Cada nivel siguiente, de cualquier clase:
   * promedio fijo de su dado (dado/2 + 1) + CON. Mínimo 1 por nivel.
   */
  get hpMax(): number {
    if (this.overrides.hp !== undefined) return this.overrides.hp;
    const con = this.mod("CON");
    return this.classes.reduce((total, c, i) => {
      const { hitDie } = classDataOf(c.id, c.homebrew);
      const first = i === 0 ? Math.max(1, hitDie + con) : 0;
      const rest = (i === 0 ? c.level - 1 : c.level) * Math.max(1, hitDie / 2 + 1 + con);
      return total + first + rest;
    }, 0);
  }

  /** Agrupados por dado, el mayor primero: "3d10 + 2d6". */
  get hitDice(): string {
    const byDie = new Map<number, number>();
    for (const c of this.classes) {
      const die = classDataOf(c.id, c.homebrew).hitDie;
      byDie.set(die, (byDie.get(die) ?? 0) + c.level);
    }
    return [...byDie].sort(([a], [b]) => b - a).map(([die, n]) => `${n}d${die}`).join(" + ");
  }

  /** Entrenamiento con armas y armaduras: la clase inicial completa + lo que aporta cada clase agregada. */
  get training(): { armor: ReadonlySet<ArmorType>; shields: boolean; weapons: ReadonlySet<WeaponCategory> } {
    const [first, ...rest] = this.classes.map((c) => classDataOf(c.id, c.homebrew));
    const armor = new Set<ArmorType>(first!.armor);
    const weapons = new Set<WeaponCategory>(first!.weapons);
    let shields = first!.shields;
    for (const c of rest) {
      c.multiclass?.armor?.forEach((a) => armor.add(a));
      c.multiclass?.weapons?.forEach((w) => weapons.add(w));
      shields ||= c.multiclass?.shields === true;
    }
    return { armor, shields, weapons };
  }

  /** La CA sin catálogo: una armadura de la Forja cuenta como armadura sin datos (ver `armorClass`). */
  get ac(): number {
    return this.armorClass();
  }

  /**
   * La CA. Con armadura, la de la armadura más Destreza según el tipo (ligera completa, media hasta 2, pesada sin
   * Destreza); sin armadura, 10 + Destreza o la defensa sin armadura de la clase. El escudo suma 2. Una armadura de la
   * Forja sale de `catalog` (`stats.ac` y la sección); si no está, cuenta como 10 + Destreza, sin defensa sin armadura.
   */
  armorClass(catalog: Catalog = {}): number {
    if (this.overrides.ac !== undefined) return this.overrides.ac;
    const dex = this.mod("DEX");
    const shield = this.shield ? 2 : 0;
    if (!this.armor) {
      // No se acumula: vale la de la primera clase (en orden) que la tenga.
      const extra = this.classes.map((c) => classDataOf(c.id, c.homebrew).unarmoredDefense).find(Boolean);
      // El Monje pierde la defensa sin armadura si usa escudo.
      if (extra && !(extra === "WIS" && this.shield)) return 10 + dex + this.mod(extra) + shield;
      return 10 + dex + shield;
    }
    const worn = this.armorData(catalog);
    if (!worn) return 10 + dex + shield;
    const { type, ac } = worn;
    const base = type === "light" ? ac + dex : type === "medium" ? ac + Math.min(dex, 2) : ac;
    return base + shield;
  }

  /** El tipo y la CA base de la armadura puesta: de `ARMOR`, o de la Forja con `catalog`. Sin armadura o sin datos, nada. */
  armorData(catalog: Catalog = {}): ArmorData | undefined {
    if (!this.armor) return undefined;
    return typeof this.armor === "string" ? ARMOR[this.armor] : forgeArmorData(catalog.forge?.[this.armor.forge]);
  }

  /** El nombre de la armadura en `locale` («Cota de malla»), con el catálogo para las de la Forja («forja #7» si no está). */
  armorName(locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): string | undefined {
    if (!this.armor) return undefined;
    return typeof this.armor === "string" ? ARMOR[this.armor].name[locale] : displayName(catalog, this.armor, locale);
  }

  /** `martialIf` (Monje, Pícaro) solo cuenta como clase inicial. */
  isProficientWith(weapon: WeaponData): boolean {
    if (this.training.weapons.has(weapon.category)) return true;
    return weapon.category === "martial" && (this.classData.martialIf ?? []).some((p) => weapon.properties.includes(p));
  }

  /** Los datos de un arma para el ataque: los de la tabla o los propios, o los de la Forja con `catalog`. */
  weaponData(weapon: ResolvedWeapon, catalog: Catalog = {}): WeaponData | undefined {
    return weapon.forge === undefined ? weapon.data : forgeWeaponData(catalog.forge?.[weapon.forge]);
  }

  /** El nombre de un arma en `locale`; el de una de la Forja sale de `catalog` («forja #7» si no está). */
  weaponName(weapon: ResolvedWeapon, locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): string {
    return weapon.forge === undefined ? weapon.name[locale] : displayName(catalog, { forge: weapon.forge }, locale);
  }

  /**
   * Bonificador de ataque y daño ("1d4+2 contundente", con el tipo de daño en `locale`).
   * A distancia usa DEX; sutil, la mejor entre STR y DEX; el resto, STR. Un arma de la Forja necesita `catalog`:
   * sin él no hay ataque.
   */
  attack(weapon: ResolvedWeapon, locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): { bonus: number; damage: string } | undefined {
    const data = this.weaponData(weapon, catalog);
    if (!data) return undefined;
    const { properties, die, damageType } = data;
    const str = this.mod("STR");
    const dex = this.mod("DEX");
    const mod = properties.includes("ranged") ? dex : properties.includes("finesse") ? Math.max(str, dex) : str;
    const prof = weapon.custom || this.isProficientWith(data) ? this.proficiencyBonus : 0;
    return { bonus: mod + prof, damage: `${die}${mod ? withSign(mod) : ""} ${DAMAGE_TYPES[damageType].name[locale]}` };
  }

  /**
   * Las notas de la fila de un arma: sus propiedades. En una de la Forja, con el alcance y el daño a dos manos
   * («munición (24/96 m), recarga»); sin datos, el aviso de que va sin ataque calculado.
   */
  weaponNotes(weapon: ResolvedWeapon, locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): string | undefined {
    if (weapon.forge === undefined) return weapon.data?.properties.map((p) => WEAPON_PROPERTIES[p].name[locale]).join(", ");
    const info = catalog.forge?.[weapon.forge];
    return forgeWeaponData(info) ? forgeWeaponNotes(info!.stats as ForgeWeaponStats, locale) : NO_ATTACK[locale];
  }

  /** La de la primera clase lanzadora, en orden (la hoja tiene un solo campo). */
  get spellcastingAbility(): Ability | undefined {
    return this.classes.map((c) => classDataOf(c.id, c.homebrew).spellcasting).find(Boolean);
  }

  get spellSaveDc(): number | undefined {
    const a = this.spellcastingAbility;
    return a ? 8 + this.proficiencyBonus + this.mod(a) : undefined;
  }

  get spellAttackBonus(): number | undefined {
    const a = this.spellcastingAbility;
    return a ? this.proficiencyBonus + this.mod(a) : undefined;
  }

  /** Velocidad en metros: la de la especie, salvo que se fije en `over.speed`. */
  get speed(): number {
    return this.overrides.speed ?? this.speedOfSpecies;
  }

  private get speedOfSpecies(): number {
    return this.speciesData.speed;
  }

  /** Ids que hay que pedirle a la base antes de `toSheetValues({ catalog })`. */
  get spellIds(): number[] {
    return idsOf(this.spells);
  }

  get featIds(): number[] {
    return idsOf(this.feats);
  }

  /** Ids de las tarjetas de una tabla que hay en el equipo. */
  gearIds(kind: CardKind): number[] {
    return this.equipment.flatMap((g) => (typeof g === "string" || refKind(g) !== kind ? [] : ["herb" in g ? g.herb : g.forge]));
  }

  get herbIds(): number[] {
    return this.gearIds("herb");
  }

  /** Ids de la Forja: los del equipo, las armas y la armadura, sin repetir. */
  get forgeIds(): number[] {
    const weapons = this.weapons.flatMap((w) => (w.forge === undefined ? [] : [w.forge]));
    const armor = this.armor && typeof this.armor !== "string" ? [this.armor.forge] : [];
    return [...new Set([...this.gearIds("forge"), ...weapons, ...armor])];
  }

  /** "Guerrero" con una sola clase; "Guerrero 3 / Mago 2" en multiclase ("Fighter 3 / Wizard 2" en inglés). */
  classLabel(locale: Locale = DEFAULT_LOCALE): string {
    if (!this.isMulticlass) return this.classData.name[locale];
    return this.classes.map((c) => `${classDataOf(c.id, c.homebrew).name[locale]} ${c.level}`).join(" / ");
  }

  /** Subclases unidas con " / ". En multiclase, las clases sin subclase llevan "—" para conservar el orden. */
  subclassLabel(locale: Locale = DEFAULT_LOCALE): string | undefined {
    if (!this.classes.some((c) => c.subclass)) return undefined;
    const name = (sub: string) => SUBCLASSES[sub as keyof typeof SUBCLASSES]?.name[locale] ?? sub;
    if (!this.isMulticlass) return name(this.classes[0]!.subclass!);
    return this.classes.map((c) => (c.subclass ? name(c.subclass) : NO_SUBCLASS)).join(" / ");
  }

  // ── Salida ─────────────────────────────────────────────

  /** JSON compacto, sin nada calculado. Es lo que viaja por la API y lo que usa `JSON.stringify`. */
  toJSON(): CharacterPayload {
    // Una homebrew con datos propios solo cabe en la forma de lista (aunque sea una sola clase).
    const asList = this.isMulticlass || this.classes.some((c) => c.homebrew);
    const payload: CharacterPayload = asList
      ? { name: this.name, species: this.species, cls: this.classes.map(classEntry), ...this.basePayload() }
      : { name: this.name, species: this.species, cls: this.classId, lvl: this.level, ...this.basePayload() };
    if (!asList && this.classes[0]!.subclass) payload.sub = this.classes[0]!.subclass;
    if (this.background) payload.bg = this.background;
    if (this.weapons.length) {
      payload.weapons = this.weapons.map((w) => {
        if (w.id) return w.id;
        if (w.forge !== undefined) return { forge: w.forge };
        // Las propias tienen el mismo nombre en los tres idiomas.
        if (!w.data) return w.name[DEFAULT_LOCALE];
        const { die, damageType, properties } = w.data;
        return { name: w.name[DEFAULT_LOCALE], dice: die, dmg: damageType, ...(properties.length ? { props: [...properties] } : {}) };
      });
    }
    if (this.armor) payload.armor = typeof this.armor === "string" ? this.armor : { forge: this.armor.forge };
    if (this.shield) payload.shield = true;
    if (this.tools.length) payload.tools = [...this.tools];
    if (this.languages.length) payload.langs = [...this.languages];
    if (this.equipment.length) payload.gear = this.equipment.map((g) => (typeof g === "string" ? g : { ...g }));
    if (this.traits.length) payload.traits = this.traits.map((t) => ({ ...t }));
    if (this.feats.length) payload.feats = this.feats.map((f) => (typeof f === "number" ? f : { ...f }));
    if (this.spells.length) payload.spells = this.spells.map((sp) => (typeof sp === "number" ? sp : { ...sp }));
    // Las salvaciones de la clase no viajan: se deducen.
    const classSaves = new Set<Ability>(this.classData.saves);
    const extra = ABILITIES.filter((a) => this.extraSaves.has(a) && !classSaves.has(a));
    if (extra.length) payload.saves = extra;
    else delete payload.saves;
    if (this.gender) payload.gender = this.gender;
    if (this.scoring) payload.scoring = this.scoring;
    if (this.appearance) payload.look = this.appearance;
    if (this.portrait) payload.portrait = this.portrait;
    if (this.backstory) payload.story = this.backstory;
    if (this.chronicle) payload.chronicle = this.chronicle;
    if (this.magicItems.length) payload.items = [...this.magicItems];
    if (this.potions.length) payload.potions = [...this.potions];
    if (this.scrolls.length) payload.scrolls = [...this.scrolls];
    if (this.alignment) payload.align = this.alignment;
    const coins = Object.fromEntries(COINS.filter((c) => this.coins[c] > 0).map((c) => [c, this.coins[c]]));
    if (Object.keys(coins).length) payload.coins = coins;
    return payload;
  }

  /**
   * Expande todo a las claves de la hoja de personaje (`@repo/character-sheet`). Las casillas en false se omiten.
   * `catalog` resuelve los ids de conjuros, dotes, del herbolario y de la Forja (también el ataque de sus armas y la CA
   * de su armadura); un conjuro o una dote que no esté se muestra con su id, y una referencia del equipo, un arma o
   * una armadura, con su tipo («forja #7»).
   * `locale` (por defecto `es`) elige el idioma de los nombres de tabla, las unidades (pies en inglés,
   * metros en español y portugués) y los textos que se generan.
   */
  toSheetValues({ catalog = {}, locale = DEFAULT_LOCALE }: SheetValuesOptions = {}): SheetValuesRecord {
    const v: SheetValuesRecord = {};
    const put = (k: string, value: string | number | boolean | undefined) => {
      if (value === undefined || value === false || value === "") return;
      v[k] = typeof value === "number" ? String(value) : value;
    };
    const species = this.speciesData;
    const training = this.training;

    put("name", this.name);
    put("background", this.background && (BACKGROUNDS[this.background as keyof typeof BACKGROUNDS]?.name[locale] ?? this.background));
    put("class", this.classLabel(locale));
    put("subclass", this.subclassLabel(locale));
    const homebrew = this.classes.filter((c) => c.homebrew);
    if (homebrew.length) {
      const data = Object.fromEntries(homebrew.map((c) => {
        const { hd, saves, cast } = classEntry(c);
        return [c.id, { hd, saves, ...(cast ? { cast } : {}) }];
      }));
      put(SHEET_CLASS_DATA_KEY, JSON.stringify(data));
    }
    put("species", species.name[locale]);
    put("level", this.level);
    put("ac", this.armorClass(catalog));
    // La armadura y el escudo, para que guardar desde la hoja no los pierda. El nombre es solo para mostrar.
    if (this.armor) put(SHEET_ARMOR_KEY, typeof this.armor === "string" ? this.armor : JSON.stringify({ forge: this.armor.forge }));
    put(SHEET_ARMOR_NAME_KEY, this.armorName(locale, catalog));
    put(SHEET_SHIELD_KEY, this.shield);
    put(SHEET_GENDER_KEY, this.gender);
    put(SHEET_SCORING_KEY, this.scoring);
    put(SHEET_PORTRAIT_KEY, this.portrait);
    put("hp_max", this.hpMax);
    put("hp_current", this.hpMax);
    put("hit_dice_max", this.hitDice);
    put("proficiency_bonus", withSign(this.proficiencyBonus));
    put("initiative", withSign(this.initiative));
    put("speed", formatDistance(this.speed, locale));
    put("size", SIZES[species.size].abbr[locale]);
    put("passive_perception", this.passivePerception);

    for (const a of ABILITIES) {
      const p = a.toLowerCase();
      put(`${p}.score`, this.abilities[a]);
      put(`${p}.mod`, withSign(this.mod(a)));
      put(`${p}.save`, withSign(this.save(a)));
      put(`${p}.save_prof`, this.saveProficiencies.has(a));
    }
    for (const skill of SKILL_LIST) {
      const { ability, key } = SKILLS[skill];
      const k = `${ability.toLowerCase()}.${key}`;
      put(k, withSign(this.skillValue(skill)));
      put(`${k}_prof`, this.proficiencies.has(skill));
    }

    const weaponRefs: [string, CardRef][] = [];
    this.weapons.slice(0, WEAPON_ROWS).forEach((weapon, i) => {
      const row = `weapons_and_cantrips.${i + 1}`;
      const atk = this.attack(weapon, locale, catalog);
      put(`${row}.name`, this.weaponName(weapon, locale, catalog));
      put(`${row}.attack_bonus_dc`, atk && withSign(atk.bonus));
      put(`${row}.damage_type`, atk?.damage);
      put(`${row}.notes`, this.weaponNotes(weapon, locale, catalog));
      if (weapon.forge !== undefined) weaponRefs.push([String(i + 1), { forge: weapon.forge }]);
    });
    put(SHEET_WEAPON_REFS_KEY, sheetCardRefs(weaponRefs));

    put("class_features_col1", traitsAsText(this.traits));
    const feats = this.feats.map((f): FeatInfo => (typeof f === "number" ? (catalog.feats?.[f] ?? { name: String(f) }) : f));
    put("feats", traitsAsText(feats));
    const featRefs = Object.fromEntries(this.feats.flatMap((f, i) => (typeof f === "number" ? [[feats[i]!.name, f]] : [])));
    if (Object.keys(featRefs).length) put(SHEET_FEAT_REFS_KEY, JSON.stringify(featRefs));
    const spellRefs: Record<string, number> = {};
    this.spells.slice(0, SPELL_ROWS).forEach((ref, i) => {
      const row = `cantrips_and_spells.${i + 1}`;
      if (typeof ref === "number") spellRefs[i + 1] = ref;
      const spell: Partial<SpellInfo> & { name: string } = typeof ref === "number" ? (catalog.spells?.[ref] ?? { name: String(ref) }) : ref;
      put(`${row}.name`, spell.name);
      put(`${row}.level`, spell.lvl === undefined ? undefined : spell.lvl === 0 ? CANTRIP_MARK[locale] : spell.lvl);
      put(`${row}.casting_time`, spell.time);
      put(`${row}.range`, spell.range);
      put(`${row}.concentration`, spell.conc === true);
      put(`${row}.ritual`, spell.ritual === true);
      put(`${row}.material`, spell.mat === true);
      put(`${row}.notes`, spell.notes);
    });
    if (Object.keys(spellRefs).length) put(SHEET_SPELL_REFS_KEY, JSON.stringify(spellRefs));
    const darkvision = species.darkvision
      ? `${SENSES.darkvision[locale]} (${formatDistance(species.darkvision, locale)}).\n`
      : "";
    put("species_traits", `${darkvision}${species.traits[locale]}`.trim());
    put("armor_light", training.armor.has("light"));
    put("armor_medium", training.armor.has("medium"));
    put("armor_heavy", training.armor.has("heavy"));
    put("shields", training.shields);
    put("weapons", (["simple", "martial"] as const).filter((c) => training.weapons.has(c))
      .map((c) => WEAPON_CATEGORIES[c].name[locale]).join(", "));
    put("tools", this.tools.join(", "));

    const sa = this.spellcastingAbility;
    if (sa) {
      put("spellcasting_ability", ABILITY_INFO[sa].abbr[locale]);
      put("spellcasting_mod", withSign(this.mod(sa)));
      put("spell_save_dc", this.spellSaveDc);
      put("spell_attack_bonus", withSign(this.spellAttackBonus!));
    }

    put("appearance", this.appearance);
    put("backstory_personality", this.backstory);
    // Hoja 3: la historia completa y el tesoro, una línea por ítem.
    put("chronicle", this.chronicle);
    put("magic_items", this.magicItems.join("\n"));
    put("potions", this.potions.join("\n"));
    put("scrolls", this.scrolls.join("\n"));
    put("alignment", this.alignment && ALIGNMENTS[this.alignment].name[locale]);
    put("languages", this.languages.join(", "));
    // Una referencia que no está en el catálogo se muestra con su tipo («forja #7»); `gear_refs` la conserva al guardar.
    const gear = this.equipment.map((g) => (typeof g === "string" ? g : displayName(catalog, g, locale)));
    put("equipment", gear.join(", "));
    put(SHEET_GEAR_REFS_KEY, sheetCardRefs(this.equipment.flatMap((g, i): [string, CardRef][] => (typeof g === "string" ? [] : [[gear[i]!, g]]))));
    for (const c of COINS) put(c, this.coins[c] || undefined);
    return v;
  }

  /**
   * "Dagna Picoroca · enano, civil 1" o "… · enano, guerrero 3 / mago 2": para mostrar después de generar.
   * En inglés: "Dagna Picoroca · dwarf, fighter 3 / wizard 2".
   */
  summary(locale: Locale = DEFAULT_LOCALE): string {
    const label = this.classLabel(locale);
    const cls = this.isMulticlass ? label : `${label} ${this.level}`;
    return `${this.name} · ${this.speciesData.name[locale].toLocaleLowerCase(locale)}, ${cls.toLocaleLowerCase(locale)}`;
  }
}
