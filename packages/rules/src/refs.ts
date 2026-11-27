/**
 * Referencias a contenido que vive en la base de datos (conjuros, dotes) y rasgos con nombre.
 * En el payload viaja el `uid` (un string) para no gastar tokens; si es homebrew y no está en la base,
 * viaja la información mínima en línea. Los `uid` se resuelven con un `Catalog` que arma la app desde la DB.
 */
import { asText } from "./normalize";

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

/** `uid` de la base, o la información en línea si no está en la base. */
export type SpellRef = string | SpellInfo;
export type FeatRef = string | FeatInfo;

/** Lo que la app trae de la base para los `uid` de una ficha. */
export interface Catalog {
  spells?: Readonly<Record<string, SpellInfo>>;
  feats?: Readonly<Record<string, FeatInfo>>;
}

/** Rasgo con nombre: de clase, de oficio, de monstruo. */
export interface TraitPayload { name: string; desc?: string }

const items = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : raw == null ? [] : [raw]);
const asUid = (x: unknown): string | undefined => {
  if (typeof x === "number") return String(x);
  return typeof x === "string" && x.trim() ? x.trim() : undefined;
};
const asRecord = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

export function readSpellRefs(raw: unknown, warnings: string[]): SpellRef[] {
  const seen = new Set<string>();
  return items(raw).flatMap((x): SpellRef[] => {
    const uid = asUid(x);
    if (uid) {
      if (seen.has(uid)) return [];
      seen.add(uid);
      return [uid];
    }
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push("spells: conjuro sin uid ni nombre; se descarta.");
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
  const seen = new Set<string>();
  return items(raw).flatMap((x): FeatRef[] => {
    const uid = asUid(x);
    if (uid) {
      if (seen.has(uid)) return [];
      seen.add(uid);
      return [uid];
    }
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push("feats: dote sin uid ni nombre; se descarta.");
      return [];
    }
    const desc = asText(o.desc);
    return [desc ? { name, desc } : { name }];
  });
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

/** Los `uid` de una lista de referencias: lo que hay que pedirle a la base. */
export const uidsOf = (refs: readonly (string | object)[]) => refs.filter((r): r is string => typeof r === "string");
