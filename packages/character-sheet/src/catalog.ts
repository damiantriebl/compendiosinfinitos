/**
 * Buscador de conjuros, dotes y del herbolario en la hoja (`docs/specs/user-cards.md`, `docs/specs/herbarium.md`).
 *
 * La hoja no conoce la red: quien la monta le pasa un `CatalogPicker` (igual que le pasa las `options`). Sin picker,
 * el nombre del conjuro y las dotes son texto, como siempre.
 *
 * Las formas de `CatalogSpellInfo`, `CatalogFeatInfo` y `CatalogHerbInfo` son las de `SpellInfo`, `FeatInfo` y `HerbInfo` de `@repo/rules`
 * (`packages/rules/src/refs.ts`): la web puede pasar lo que le da el `catalog` tal cual.
 */
import type { Locale } from "@repo/i18n";
import { CANTRIP_MARK } from "./primitives/number-format";
import type { SheetValues } from "./types";

export type CatalogKind = "spell" | "feat" | "herb";

/** Un resultado de la búsqueda. `mine`: es una tarjeta del usuario (si no, de la SRD). */
export interface CatalogHit {
  id: number;
  name: string;
  /** Conjuros: nivel (0 = truco) y escuela. */
  level?: number;
  school?: string;
  /** Dotes y herbolario: categoría (`origin`, `poison`…). */
  category?: string;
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

/** Un conjuro (con `lvl`), una dote o una entrada del herbolario, según el `kind` que se pidió. */
export type CatalogInfo = CatalogSpellInfo | CatalogFeatInfo | CatalogHerbInfo;

export interface CatalogPicker {
  /** Busca por nombre en la SRD y en las tarjetas del usuario. */
  search(kind: CatalogKind, query: string): Promise<CatalogHit[]>;
  /** El detalle de un resultado elegido. Quien monta la hoja lo suma a su `catalog`, para guardar el id. */
  pick(kind: CatalogKind, id: number): Promise<CatalogInfo | null>;
  /** Abre el editor de tarjetas con `name` ya escrito. `null` si se cancela (o no hay sesión). */
  create(kind: CatalogKind, name: string): Promise<{ id: number; info: CatalogInfo } | null>;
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
 */
export const SPELL_REFS_KEY = "extra.spell_refs";
export const FEAT_REFS_KEY = "extra.feat_refs";
export const GEAR_REFS_KEY = "extra.gear_refs";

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

/** El JSON de referencias con `key` apuntando a `id`. Un JSON roto empieza de cero. */
export function withRef(raw: unknown, key: string, id: number): string {
  return JSON.stringify({ ...parseRefs(raw), [key]: id });
}

/** A qué id apunta `key` en un JSON de referencias, o `undefined` si no apunta a un id válido. */
export function readRef(raw: unknown, key: string): number | undefined {
  const id = parseRefs(raw)[key];
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : undefined;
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
