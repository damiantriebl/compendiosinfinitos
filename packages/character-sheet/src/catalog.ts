/**
 * Buscador de conjuros y dotes en la hoja (`docs/specs/user-cards.md`).
 *
 * La hoja no conoce la red: quien la monta le pasa un `CatalogPicker` (igual que le pasa las `options`). Sin picker,
 * el nombre del conjuro y las dotes son texto, como siempre.
 *
 * Las formas de `CatalogSpellInfo` y `CatalogFeatInfo` son las de `SpellInfo` y `FeatInfo` de `@repo/rules`
 * (`packages/rules/src/refs.ts`): la web puede pasar lo que le da el `catalog` tal cual.
 */
import type { Locale } from "@repo/i18n";
import { CANTRIP_MARK } from "./primitives/number-format";
import type { SheetValues } from "./types";

export type CatalogKind = "spell" | "feat";

/** Un resultado de la búsqueda. `mine`: es una tarjeta del usuario (si no, de la SRD). */
export interface CatalogHit {
  id: number;
  name: string;
  /** Conjuros: nivel (0 = truco) y escuela. */
  level?: number;
  school?: string;
  /** Dotes: categoría. */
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

/** Un conjuro (con `lvl`) o una dote, según el `kind` que se pidió. */
export type CatalogInfo = CatalogSpellInfo | CatalogFeatInfo;

export interface CatalogPicker {
  /** Busca por nombre en la SRD y en las tarjetas del usuario. */
  search(kind: CatalogKind, query: string): Promise<CatalogHit[]>;
  /** El detalle de un resultado elegido. Quien monta la hoja lo suma a su `catalog`, para guardar el id. */
  pick(kind: CatalogKind, id: number): Promise<CatalogInfo | null>;
  /** Abre el editor de tarjetas con `name` ya escrito. `null` si se cancela (o no hay sesión). */
  create(kind: CatalogKind, name: string): Promise<{ id: number; info: CatalogInfo } | null>;
}

/** La información como conjuro: sin `lvl` (no debería pasar) es un truco. */
export const asSpellInfo = (info: CatalogInfo): CatalogSpellInfo => ("lvl" in info ? info : { ...info, lvl: 0 });

/**
 * Claves ocultas con a qué id apunta cada fila: `{ "<fila>": id }` y `{ "<nombre>": id }`. Son las mismas que
 * `SHEET_SPELL_REFS_KEY` y `SHEET_FEAT_REFS_KEY` de `@repo/rules`, que las lee al guardar.
 */
export const SPELL_REFS_KEY = "extra.spell_refs";
export const FEAT_REFS_KEY = "extra.feat_refs";

/** Mis tarjetas primero; dentro de cada grupo, el orden de la búsqueda. */
export const orderHits = (hits: readonly CatalogHit[]): CatalogHit[] => [
  ...hits.filter((h) => h.mine),
  ...hits.filter((h) => !h.mine),
];

/** El JSON de referencias con `key` apuntando a `id`. Un JSON roto empieza de cero. */
export function withRef(raw: unknown, key: string, id: number): string {
  let refs: Record<string, unknown> = {};
  if (typeof raw === "string" && raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) refs = parsed as Record<string, unknown>;
    } catch {
      // Se reemplaza.
    }
  }
  return JSON.stringify({ ...refs, [key]: id });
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
