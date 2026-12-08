/**
 * Referencias a contenido que vive en la base de datos (conjuros, dotes) y rasgos con nombre.
 * En el payload viaja el id entero de la base (`spells: [3, 18]`) para no gastar tokens; si es homebrew y no está
 * en la base, viaja la información mínima en línea. Los ids se resuelven con un `Catalog` que arma la app desde la DB.
 */
import { DEFAULT_LOCALE, LOCALES, type Locale, type Localized } from "@repo/i18n";
import { asList, asText } from "./normalize";

/** Conjuro homebrew (o ya resuelto desde la base). `lvl` 0 es truco. */
export interface SpellInfo {
  name: string;
  lvl: number;
  /** Tiempo de lanzamiento: "1 acción". */
  time?: string;
  range?: string;
  conc?: boolean;
  ritual?: boolean;
  /** Requiere componente material. */
  mat?: boolean;
  notes?: string;
}

export interface FeatInfo { name: string; desc?: string }

/** Entrada del herbolario: en el equipo solo se muestra el nombre. */
export interface HerbInfo { name: string }

/**
 * Datos de un arma de la Forja (`WeaponStats` de `apps/api/catalog/models.py`). El alcance va en pies, como en la SRD.
 */
export interface ForgeWeaponStats {
  /** «1d8», «2d6» o un número fijo («1»). */
  damage: string;
  damage_type: string;
  mastery?: string;
  properties?: { id: string; range?: [number, number]; ammo?: string; dice?: string; unless_mounted?: boolean }[];
  /** Clave equivalente en `WEAPONS`, si la hay. */
  rules_id?: string;
}

/** Datos de una armadura de la Forja (`ArmorStats`). En un escudo, `ac` es el bono. */
export interface ForgeArmorStats {
  ac: number;
  strength?: number;
  stealth_disadvantage?: boolean;
  /** Clave equivalente en `ARMOR`, si la hay. */
  rules_id?: string;
}

/**
 * Objeto de la Forja (`docs/specs/forge.md`), como lo trae `catalog_for`: el nombre para el equipo, y la categoría,
 * la sección y los `stats` para calcular el ataque de un arma o la CA de una armadura.
 */
export interface ForgeInfo {
  name: string;
  /** `weapon`, `armor`, `magic`, `trinket` o `gear`. */
  category?: string;
  /** Por ejemplo `martial_melee` o `heavy`. */
  section?: string;
  stats?: ForgeWeaponStats | ForgeArmorStats | Record<string, never>;
}

/** Id entero de la base, o la información en línea si no está en la base. */
export type SpellRef = number | SpellInfo;
export type FeatRef = number | FeatInfo;

/** Las tablas de tarjetas a las que apunta una referencia con tipo. Cada una tiene sus ids: se repiten entre tablas. */
export const CARD_KINDS = ["herb", "forge"] as const;
export type CardKind = (typeof CARD_KINDS)[number];
/** Referencia a un objeto de la Forja: un arma, una armadura o cualquier objeto del equipo. */
export interface ForgeRef { forge: number }
/** Referencia con tipo a una tarjeta: `{ herb: 3 }` o `{ forge: 7 }`. */
export type CardRef = { herb: number } | ForgeRef;
/**
 * Un elemento del equipo: texto, o una referencia con tipo a una tarjeta (`{ herb: 3 }`, `{ forge: 7 }`). El tipo va
 * en la referencia porque cada tabla tiene sus ids y el equipo mezcla tablas (`docs/specs/herbarium.md`, decisión 10).
 */
export type GearRef = string | CardRef;

/** Lo que la app trae de la base para los ids de una ficha. */
export interface Catalog {
  spells?: Readonly<Record<number, SpellInfo>>;
  feats?: Readonly<Record<number, FeatInfo>>;
  herbs?: Readonly<Record<number, HerbInfo>>;
  forge?: Readonly<Record<number, ForgeInfo>>;
}

/** Rasgo con nombre: de clase, de oficio, de monstruo. */
export interface TraitPayload { name: string; desc?: string }

const items = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : raw == null ? [] : [raw]);
/** Id de la base: entero positivo. Tolera `"3"` (un modelo puede mandarlo como texto); `"sp_x"` ya no es id. */
const asId = (x: unknown): number | undefined => {
  const n = typeof x === "number" ? x : typeof x === "string" && /^\s*\d+\s*$/.test(x) ? Number(x) : NaN;
  return Number.isInteger(n) && n >= 1 ? n : undefined;
};
const asRecord = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

export function readSpellRefs(raw: unknown, warnings: string[]): SpellRef[] {
  const seen = new Set<number>();
  return items(raw).flatMap((x): SpellRef[] => {
    const id = asId(x);
    if (id !== undefined) {
      if (seen.has(id)) return [];
      seen.add(id);
      return [id];
    }
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push("spells: conjuro sin id ni nombre; se descarta.");
      return [];
    }
    const lvl = Math.round(Number(o.lvl ?? 0));
    const valid = Number.isFinite(lvl) && lvl >= 0 && lvl <= 9;
    if (!valid) warnings.push(`spells.${name}: nivel «${String(o.lvl)}» inválido; queda como truco.`);
    const spell: SpellInfo = { name, lvl: valid ? lvl : 0 };
    const time = asText(o.time, 40);
    const range = asText(o.range, 40);
    const notes = asText(o.notes, 200);
    if (time) spell.time = time;
    if (range) spell.range = range;
    if (o.conc === true) spell.conc = true;
    if (o.ritual === true) spell.ritual = true;
    if (o.mat === true) spell.mat = true;
    if (notes) spell.notes = notes;
    return [spell];
  });
}

export function readFeatRefs(raw: unknown, warnings: string[]): FeatRef[] {
  const seen = new Set<number>();
  return items(raw).flatMap((x): FeatRef[] => {
    const id = asId(x);
    if (id !== undefined) {
      if (seen.has(id)) return [];
      seen.add(id);
      return [id];
    }
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push("feats: dote sin id ni nombre; se descarta.");
      return [];
    }
    const desc = asText(o.desc);
    return [desc ? { name, desc } : { name }];
  });
}

/** Una referencia con tipo a partir de su tipo y su id. */
export const cardRef = (kind: CardKind, id: number): CardRef => (kind === "herb" ? { herb: id } : { forge: id });
/** De qué tabla es una referencia. */
export const refKind = (ref: CardRef): CardKind => ("herb" in ref ? "herb" : "forge");
/** El id de una referencia, dentro de su tabla. */
export const refId = (ref: CardRef): number => ("herb" in ref ? ref.herb : ref.forge);
/** Clave única de una referencia: `herb:7` y `forge:7` son distintas. */
export const refKey = (ref: CardRef) => `${refKind(ref)}:${refId(ref)}`;

/**
 * Lee una referencia con tipo (`{ herb: 3 }`, `{ forge: 7 }`). `undefined` si no tiene exactamente uno de los tipos
 * conocidos con un id válido: `{ herb: 3, forge: 7 }` es ambigua y no se adivina.
 */
export function readCardRef(raw: unknown): CardRef | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const kinds = CARD_KINDS.filter((k) => o[k] !== undefined);
  if (kinds.length !== 1) return undefined;
  const id = asId(o[kinds[0]!]);
  return id === undefined ? undefined : cardRef(kinds[0]!, id);
}

/** Lee `{ forge: id }`: un arma o una armadura de la Forja. */
export function readForgeRef(raw: unknown): ForgeRef | undefined {
  const ref = readCardRef(raw);
  return ref && "forge" in ref ? ref : undefined;
}

/**
 * El equipo: `{ herb: id }` y `{ forge: id }` quedan como referencias; el texto se parte por `,`, `;` y salto de
 * línea, como siempre (`asList`). Sin repetidos: el texto por texto y las referencias por tipo e id, así
 * `{ herb: 7 }` y `{ forge: 7 }` conviven. Una referencia rota (sin tipo o sin id válido) se descarta con aviso.
 */
export function readGearRefs(raw: unknown, warnings: string[]): GearRef[] {
  const seenText = new Set<string>();
  const seenRefs = new Set<string>();
  return items(raw).flatMap((x): GearRef[] => {
    if (x && typeof x === "object" && !Array.isArray(x)) {
      const ref = readCardRef(x);
      if (!ref) {
        warnings.push("gear: referencia sin tipo (herb o forge) o sin id válido; se descarta.");
        return [];
      }
      if (seenRefs.has(refKey(ref))) return [];
      seenRefs.add(refKey(ref));
      return [ref];
    }
    return asList(x).filter((t) => !seenText.has(t) && seenText.add(t));
  });
}

/**
 * Cómo se muestra una referencia que no está en el catálogo: «forja #7», «herbolario #7». Con el tipo a la vista,
 * `{ herb: 7 }` y `{ forge: 7 }` no se pisan en la hoja (`docs/specs/forge.md`, decisión 14).
 */
export const UNRESOLVED_REF: Readonly<Record<CardKind, Localized>> = {
  herb: { es: "herbolario #{id}", en: "herbarium #{id}", pt: "herbário #{id}" },
  forge: { es: "forja #{id}", en: "forge #{id}", pt: "forja #{id}" },
};

/** «forja #7» en el idioma pedido. */
export const unresolvedName = (ref: CardRef, locale: Locale = DEFAULT_LOCALE) =>
  UNRESOLVED_REF[refKind(ref)][locale].replace("{id}", String(refId(ref)));

/** El nombre de una referencia en el catálogo de su tabla, o `undefined` si no está. */
export function refName(catalog: Catalog, ref: CardRef): string | undefined {
  return "herb" in ref ? catalog.herbs?.[ref.herb]?.name : catalog.forge?.[ref.forge]?.name;
}

/** Lo que muestra la hoja: el nombre del catálogo o, si no está, «forja #7». */
export const displayName = (catalog: Catalog, ref: CardRef, locale: Locale = DEFAULT_LOCALE) =>
  refName(catalog, ref) ?? unresolvedName(ref, locale);

/**
 * Si `name` sigue siendo el de `ref`: el del catálogo o, si no está, el que muestra una referencia sin resolver en
 * cualquier idioma (o el id pelado, como se mostraba antes de la Forja).
 */
export function refMatchesName(catalog: Catalog, ref: CardRef, name: string): boolean {
  const known = refName(catalog, ref);
  if (known !== undefined) return sameName(known, name);
  return name.trim() === String(refId(ref)) || LOCALES.some((l) => sameName(unresolvedName(ref, l), name));
}

/** "Nombre: descripción" → `{ name, desc }`; sin ": " es solo el nombre. */
export function traitFromLine(line: string): TraitPayload {
  const i = line.indexOf(": ");
  return i > 0 ? { name: line.slice(0, i).trim(), desc: line.slice(i + 2).trim() } : { name: line.trim() };
}

/** Rasgos como lista de `{ name, desc? }`. Tolera también texto: cada línea es un rasgo "Nombre: descripción". */
export function readTraits(raw: unknown, field: string, warnings: string[]): TraitPayload[] {
  const list = typeof raw === "string" ? raw.split("\n") : items(raw);
  return list.flatMap((x): TraitPayload[] => {
    if (typeof x === "string") return x.trim() ? [traitFromLine(x)] : [];
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push(`${field}: rasgo sin nombre; se descarta.`);
      return [];
    }
    const desc = asText(o.desc);
    return [desc ? { name, desc } : { name }];
  });
}

/** "Nombre: descripción" por línea, para los campos de texto de la hoja. */
export const traitsAsText = (traits: readonly TraitPayload[]) =>
  traits.map((t) => (t.desc ? `${t.name}: ${t.desc}` : t.name)).join("\n");

/** Nombre comparable: sin mayúsculas ni espacios de más. "  Bola  de Fuego " y "bola de fuego" son el mismo. */
export const nameKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** Si dos nombres son el mismo para la hoja (sin mayúsculas ni espacios de más). `undefined` no coincide con nada. */
export const sameName = (a: string | undefined, b: string) => a !== undefined && nameKey(a) === nameKey(b);

/**
 * Lee un JSON de referencias de la hoja (`{ "<fila o nombre>": id }`). Lo que no es un id válido se descarta, y un
 * JSON roto es como no tener referencias.
 */
export function readSheetRefs(raw: string | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).flatMap(([k, v]) => {
        const id = asId(v);
        return id === undefined ? [] : [[k, id]];
      }),
    );
  } catch {
    return {};
  }
}

/**
 * Lee un JSON de referencias con tipo de la hoja (`extra.gear_refs`, `extra.weapon_refs`):
 * `{ "<nombre o fila>": { "forge": 7 } }`. Un número pelado es del herbolario (el formato de antes de la Forja). Una
 * lista guarda varias referencias con el mismo nombre (una «Cuerda» del herbolario y otra de la Forja), en el orden
 * en que aparecen. Lo que no se entiende se descarta, y un JSON roto es como no tener referencias.
 */
export function readSheetCardRefs(raw: string | undefined): Record<string, CardRef[]> {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const one = (v: unknown): CardRef | undefined => {
    if (typeof v === "number" || typeof v === "string") {
      const id = asId(v);
      return id === undefined ? undefined : { herb: id };
    }
    return readCardRef(v);
  };
  return Object.fromEntries(
    Object.entries(parsed).flatMap(([k, v]) => {
      const refs = (Array.isArray(v) ? v : [v]).flatMap((x) => one(x) ?? []);
      return refs.length ? [[k, refs]] : [];
    }),
  );
}

/**
 * Al revés de `readSheetCardRefs`: el JSON con las referencias por clave. Una clave con una sola referencia la guarda
 * sola; con varias (el mismo nombre en dos tablas), una lista. `undefined` si no hay ninguna.
 */
export function sheetCardRefs(entries: readonly (readonly [string, CardRef])[]): string | undefined {
  const byKey = new Map<string, CardRef[]>();
  for (const [key, ref] of entries) byKey.set(key, [...(byKey.get(key) ?? []), ref]);
  if (!byKey.size) return undefined;
  return JSON.stringify(Object.fromEntries([...byKey].map(([k, refs]) => [k, refs.length === 1 ? refs[0] : refs])));
}

/**
 * Al revés del catálogo: de un nombre (tal como lo muestra la hoja) a su id. Así, guardar desde la hoja conserva
 * los ids en vez de convertir cada conjuro de la base en homebrew. Un nombre que no está devuelve `undefined`.
 */
export function idByName(entries: Readonly<Record<number, { name: string }>> | undefined): (name: string) => number | undefined {
  const byName = new Map<string, number>();
  for (const [id, entry] of Object.entries(entries ?? {})) {
    const n = Number(id);
    // Si dos ids comparten nombre, gana el primero: igual se conserva un id válido.
    if (Number.isInteger(n) && n >= 1 && !byName.has(nameKey(entry.name))) byName.set(nameKey(entry.name), n);
  }
  return (name) => byName.get(nameKey(name));
}

/**
 * A qué conjuro del catálogo apunta una fila de la hoja: a su referencia (`extra.spell_refs`) mientras el nombre
 * siga siendo el de ese id; si no, al id que tenga ese nombre. `undefined` si es texto escrito a mano. `byName` se
 * puede pasar armado para no indexar el catálogo una vez por fila.
 */
export function spellRowId(
  spells: Readonly<Record<number, { name: string }>> | undefined,
  ref: number | undefined,
  name: string,
  byName: (name: string) => number | undefined = idByName(spells),
): number | undefined {
  return (ref !== undefined && sameName(spells?.[ref]?.name, name) ? ref : undefined) ?? byName(name);
}

/** Los ids de una lista de referencias: lo que hay que pedirle a la base. */
export const idsOf = (refs: readonly (number | object)[]) => refs.filter((r): r is number => typeof r === "number");
