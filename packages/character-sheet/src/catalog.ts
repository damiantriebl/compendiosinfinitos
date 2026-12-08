/**
 * Buscador de conjuros, dotes, del herbolario y de la Forja en la hoja (`docs/specs/user-cards.md`,
 * `docs/specs/herbarium.md`, `docs/specs/forge.md`).
 *
 * La hoja no conoce la red ni las reglas: quien la monta le pasa un `CatalogPicker` (igual que le pasa las
 * `options`), y con él, si quiere, un `recompute` que calcula con `@repo/rules`. Sin picker, el nombre del conjuro,
 * las dotes, el equipo, las armas y la armadura son texto, como siempre.
 *
 * Las formas de `CatalogSpellInfo`, `CatalogFeatInfo`, `CatalogHerbInfo` y `CatalogForgeInfo` son las de
 * `SpellInfo`, `FeatInfo`, `HerbInfo` y `ForgeInfo` de `@repo/rules` (`packages/rules/src/refs.ts`): la web puede
 * pasar lo que le da el `catalog` tal cual.
 */
import type { Locale } from "@repo/i18n";
import { CANTRIP_MARK } from "./primitives/number-format";
import type { SheetValues } from "./types";

export type CatalogKind = "spell" | "feat" | "herb" | "forge";

/** Un resultado de la búsqueda. `mine`: es una tarjeta del usuario (si no, de la SRD). */
export interface CatalogHit {
  id: number;
  name: string;
  /** Conjuros: nivel (0 = truco) y escuela. */
  level?: number;
  school?: string;
  /** Dotes, herbolario y Forja: categoría (`origin`, `poison`, `weapon`…). En la Forja, la pestaña. */
  category?: string;
  /** Forja: la sección dentro de la categoría (`martial_melee`, `heavy`, `wondrous`…). */
  section?: string;
  /** Herbolario y Forja: la rareza (`common`… `legendary`, `artifact`, `varies`). */
  rarity?: string;
  mine: boolean;
}

/** Lo que va a la fila de conjuros. `lvl` 0 es truco; `notes`, la duración. */
export interface CatalogSpellInfo {
  name: string;
  lvl: number;
  time?: string;
  range?: string;
  conc?: boolean;
  ritual?: boolean;
  mat?: boolean;
  notes?: string;
}

export interface CatalogFeatInfo {
  name: string;
  desc?: string;
}

/** Entrada del herbolario: en el equipo solo va el nombre. */
export interface CatalogHerbInfo {
  name: string;
}

/**
 * Objeto de la Forja: el nombre, y la categoría, la sección y los `stats` con los que las reglas calculan el ataque de
 * un arma o la CA de una armadura. La hoja solo usa el nombre; el resto lo usa `recompute`.
 */
export interface CatalogForgeInfo {
  name: string;
  category?: string;
  section?: string;
  stats?: object;
}

/** Un conjuro (con `lvl`), una dote, una entrada del herbolario o un objeto de la Forja, según el `kind` pedido. */
export type CatalogInfo = CatalogSpellInfo | CatalogFeatInfo | CatalogHerbInfo | CatalogForgeInfo;

/**
 * Qué se busca en la Forja: una categoría (`weapon`, `armor`…) y, dentro de ella, solo esas secciones. Quien monta
 * la hoja lo pasa a la API; la hoja igual descarta los resultados que digan otra categoría o sección.
 */
export interface CatalogFilter {
  category?: string;
  sections?: readonly string[];
}

/** Referencia con tipo, como en el payload: `{ herb: 3 }` o `{ forge: 7 }`. Cada tabla tiene sus ids. */
export type CatalogRef = { herb: number } | { forge: number };

/** Lo que se acaba de elegir en el buscador: `recompute` lo recibe aunque el `catalog` de quien monta todavía no lo tenga. */
export interface CatalogChoice {
  kind: CatalogKind;
  id: number;
  info: CatalogInfo;
}

export interface CatalogPicker {
  /**
   * Busca por nombre en la SRD y en las tarjetas del usuario. `filter` solo llega en la Forja (las armas de la
   * tabla, las armaduras de la CA).
   */
  search(kind: CatalogKind, query: string, filter?: CatalogFilter): Promise<CatalogHit[]>;
  /** El detalle de un resultado elegido. Quien monta la hoja lo suma a su `catalog`, para guardar el id. */
  pick(kind: CatalogKind, id: number): Promise<CatalogInfo | null>;
  /**
   * Abre el editor de tarjetas con `name` ya escrito. `null` si se cancela (o no hay sesión). `filter` dice qué se
   * buscaba (en la tabla de armas, `{ category: "weapon" }`), por si el editor quiere arrancar en esa categoría.
   */
  create(kind: CatalogKind, name: string, filter?: CatalogFilter): Promise<{ id: number; info: CatalogInfo } | null>;
  /**
   * Recalcula la hoja con las reglas, que la hoja no conoce: lo natural es
   * `Character.fromSheetValues(values, locale, catalog).toSheetValues({ catalog, locale })`. Recibe la hoja con el
   * cambio ya hecho y lo que se acaba de elegir (súmenlo al catálogo para el cálculo). La hoja aplica solo lo que la
   * elección cambia, para no pisar lo escrito a mano: la CA al elegir armadura (o tildar el escudo), y el ataque, el
   * daño y las notas de la fila al agregar un arma. Sin `recompute`, esos campos no se tocan.
   */
  recompute?(values: SheetValues, chosen?: CatalogChoice): SheetValues | Promise<SheetValues>;
}

/**
 * Abre la tarjeta completa de un conjuro. Lo pasa quien monta la hoja, también en solo lectura (un link compartido):
 * la hoja solo sabe el nombre de la fila y a qué id apunta, y quien la monta conoce el catálogo.
 */
export interface CatalogViewer {
  /** El id del conjuro de la fila (con su nombre y su referencia), o `undefined` si es texto escrito a mano. */
  spellId(name: string, ref: number | undefined): number | undefined;
  open(kind: CatalogKind, id: number): void;
}

/** La información como conjuro: sin `lvl` (no debería pasar) es un truco. */
export const asSpellInfo = (info: CatalogInfo): CatalogSpellInfo => ("lvl" in info ? info : { ...info, lvl: 0 });

/**
 * Claves ocultas con a qué id apunta cada fila: `{ "<fila>": id }` y `{ "<nombre>": id }`. Son las mismas que
 * `SHEET_SPELL_REFS_KEY`, `SHEET_FEAT_REFS_KEY` y `SHEET_GEAR_REFS_KEY` de `@repo/rules`, que las lee al guardar.
 * El equipo guarda referencias con tipo (`{ "Cuerda": { "forge": 5061 } }`; un número pelado es del herbolario).
 */
export const SPELL_REFS_KEY = "extra.spell_refs";
export const FEAT_REFS_KEY = "extra.feat_refs";
export const GEAR_REFS_KEY = "extra.gear_refs";
/** Las armas de la Forja de la tabla, por fila: `{ "2": { "forge": 1019 } }` (`SHEET_WEAPON_REFS_KEY`). */
export const WEAPON_REFS_KEY = "extra.weapon_refs";
/** La armadura: un id de las reglas (`chain_mail`) o la referencia en JSON (`{"forge":2010}`) (`SHEET_ARMOR_KEY`). */
export const ARMOR_KEY = "extra.armor";
/** El nombre de la armadura, para mostrarlo: la hoja no conoce las tablas (`SHEET_ARMOR_NAME_KEY`). */
export const ARMOR_NAME_KEY = "extra.armor_name";

/** Mis tarjetas primero; dentro de cada grupo, el orden de la búsqueda. */
export const orderHits = (hits: readonly CatalogHit[]): CatalogHit[] => [
  ...hits.filter((h) => h.mine),
  ...hits.filter((h) => !h.mine),
];

/** El objeto de un JSON de referencias. Lo que no es un objeto (o un JSON roto) es como no tener ninguna. */
function parseRefs(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string" || !raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const isId = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x > 0;

/** Una referencia con tipo, o `undefined`. Un número pelado es del herbolario (el formato de antes de la Forja). */
function asCatalogRef(raw: unknown): CatalogRef | undefined {
  if (isId(raw)) return { herb: raw };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  if (isId(o.herb) && o.forge === undefined) return { herb: o.herb };
  if (isId(o.forge) && o.herb === undefined) return { forge: o.forge };
  return undefined;
}

/** El JSON de referencias con `key` apuntando a `ref`: un id (conjuros, dotes) o una referencia con tipo. */
export function withRef(raw: unknown, key: string, ref: number | CatalogRef): string {
  return JSON.stringify({ ...parseRefs(raw), [key]: ref });
}

/**
 * Como `withRef`, para el equipo, donde el mismo nombre puede estar dos veces (una «Cuerda» del herbolario y otra
 * de la Forja): suma `ref` a las de `key` y queda una lista, en el orden del texto. `keep` es cuántas veces aparece
 * ya el nombre en el texto: las referencias de más (de una línea que se borró a mano) se descartan.
 */
export function withListRef(raw: unknown, key: string, ref: CatalogRef, keep: number): string {
  const refs = parseRefs(raw);
  const current = refs[key];
  const kept = (Array.isArray(current) ? current : current === undefined ? [] : [current])
    .flatMap((r) => asCatalogRef(r) ?? [])
    .slice(0, keep);
  const next = [...kept, ref];
  return JSON.stringify({ ...refs, [key]: next.length === 1 ? next[0] : next });
}

/**
 * A qué id apunta `key` en un JSON de referencias, o `undefined`. Sin `kind`, un id pelado (conjuros y dotes). Con
 * `kind`, una referencia con tipo de esa tabla (`{ "forge": 7 }`; en el herbolario vale también el número pelado);
 * en una lista, la primera de ese tipo.
 */
export function readRef(raw: unknown, key: string, kind?: "herb" | "forge"): number | undefined {
  const value = parseRefs(raw)[key];
  if (!kind) return isId(value) ? value : undefined;
  for (const item of Array.isArray(value) ? value : [value]) {
    const ref = asCatalogRef(item);
    if (ref && kind in ref) return "herb" in ref ? ref.herb : ref.forge;
  }
  return undefined;
}

/** Los valores de la fila `row` (1–30) para un conjuro. Lo que la tarjeta no trae se limpia. */
export function spellRowValues(row: number, info: CatalogSpellInfo, locale: Locale): SheetValues {
  const k = `cantrips_and_spells.${row}`;
  return {
    [`${k}.name`]: info.name,
    [`${k}.level`]: info.lvl === 0 ? CANTRIP_MARK[locale] : String(info.lvl),
    [`${k}.casting_time`]: info.time ?? "",
    [`${k}.range`]: info.range ?? "",
    [`${k}.concentration`]: info.conc === true,
    [`${k}.ritual`]: info.ritual === true,
    [`${k}.material`]: info.mat === true,
    [`${k}.notes`]: info.notes ?? "",
  };
}

/** Las dotes con `info` agregada al final como línea «Nombre: descripción» (sin saltos de línea adentro). */
export function appendFeatLine(text: string, info: CatalogFeatInfo): string {
  const desc = info.desc?.replace(/\s*\n\s*/g, " ").trim();
  const line = desc ? `${info.name}: ${desc}` : info.name;
  const current = text.trimEnd();
  return current ? `${current}\n${line}` : line;
}

/** El equipo con `name` agregado al final, separado por «, » como lo escribe la hoja. */
export function appendGearItem(text: string, name: string): string {
  const current = text.trim().replace(/[,;]\s*$/, "");
  return current ? `${current}, ${name}` : name;
}

/** Nombre comparable, como `sameName` de las reglas: sin mayúsculas ni espacios de más. */
const nameKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** Cuántas veces está `name` en el equipo (separado por `,`, `;` o salto de línea, como lo lee la hoja al guardar). */
export function countGearItem(text: string, name: string): number {
  const wanted = nameKey(name);
  return text.split(/[,;\n]/).filter((item) => nameKey(item) === wanted).length;
}

/** Si un resultado entra en el filtro. Lo que el resultado no dice (sin categoría o sin sección) no se descarta. */
export function matchesFilter(hit: CatalogHit, filter: CatalogFilter | undefined): boolean {
  if (!filter) return true;
  if (filter.category !== undefined && hit.category !== undefined && hit.category !== filter.category) return false;
  return !filter.sections || hit.section === undefined || filter.sections.includes(hit.section);
}
