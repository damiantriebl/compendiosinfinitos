import { SENSES, type ActionPayload, type MonsterPayload, type SenseKey } from "./monster";
import type { TraitPayload } from "./refs";

/**
 * Las traducciones de un monstruo (`monsters.texts[locale]` en la base, más el nombre de `names[locale]`).
 *
 * Tienen la misma forma que los textos del payload y los pisan por posición: el rasgo 2 traducido es el rasgo 2 del
 * payload. Lo calculado (dados, CD, alcances en metros) no viaja acá: lo escribe el motor en cada idioma.
 */
export interface EntryText {
  name: string;
  desc?: string;
}

export interface ActionText extends EntryText {
  /** Solo cuando el `reach` del payload es texto (el área de una salvación); el numérico lo escribe el motor. */
  reach?: string;
}

export interface MonsterTexts {
  name?: string;
  /** Idioma del que se tradujo y hash de esos textos: para el script que sincroniza los idiomas. No se aplican. */
  source?: string;
  source_hash?: string;
  tag?: string;
  speed_text?: string;
  langs?: string[];
  gear?: string[];
  sense_notes?: Partial<Record<SenseKey, string>>;
  /** Mismo largo que en el payload: `null` donde hay un id (se traduce solo), el texto donde hay texto libre. */
  res?: (string | null)[];
  imm?: (string | null)[];
  vuln?: (string | null)[];
  cond_imm?: (string | null)[];
  traits?: EntryText[];
  actions?: ActionText[];
  bonus?: EntryText[];
  reactions?: EntryText[];
  legendary?: EntryText[];
}

const ENTRY_LISTS = ["traits", "bonus", "reactions", "legendary"] as const;
const ID_LISTS = ["res", "imm", "vuln", "cond_imm"] as const;

const text = (x: unknown): string | undefined => (typeof x === "string" && x.trim() ? x : undefined);
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** La lista traducida, solo si tiene el largo del original; si no, `undefined` (queda el original entero). */
function sameLength(original: readonly unknown[] | undefined, raw: unknown): unknown[] | undefined {
  return original && Array.isArray(raw) && raw.length === original.length ? raw : undefined;
}

/** Una lista de strings (idiomas, equipo): toda traducida o toda original. */
function strings(original: string[] | undefined, raw: unknown): string[] | undefined {
  const list = sameLength(original, raw);
  if (!list) return original;
  const out = list.map(text);
  return out.every((s): s is string => s !== undefined) ? out : original;
}

/** Rasgos y acciones: la lista con el largo del original, y en cada entrada `name`, `desc` y `reach` de texto. */
function entries<T extends TraitPayload & { reach?: ActionPayload["reach"] }>(original: T[] | undefined, raw: unknown): T[] | undefined {
  const list = sameLength(original, raw);
  if (!original || !list || !list.every(isRecord)) return original;
  return original.map((entry, i) => {
    const t = list[i] as Record<string, unknown>;
    const out = { ...entry, name: text(t.name) ?? entry.name };
    if (typeof entry.desc === "string" && text(t.desc)) out.desc = t.desc as string;
    if (typeof entry.reach === "string" && text(t.reach)) out.reach = t.reach as string;
    return out;
  });
}

/**
 * El payload con los textos de un idioma. Sin `texts`, el payload tal cual (inglés).
 *
 * Campo por campo: un campo se traduce solo si tiene la forma del original (mismo largo en las listas, string no
 * vacío en los textos); si no, queda el original y el resto se traduce igual. No confía en la forma de `texts`, que
 * puede venir de un modelo o de un homebrew. No mira `source_hash`: una traducción vieja con la forma correcta se
 * muestra. No muta el payload.
 */
export function applyMonsterTexts(payload: MonsterPayload, texts?: MonsterTexts | null): MonsterPayload {
  if (!isRecord(texts)) return payload;
  const t: Record<string, unknown> = texts;
  const out: MonsterPayload = { ...payload, name: text(t.name) ?? payload.name };

  if (payload.tag !== undefined) out.tag = text(t.tag) ?? payload.tag;
  if (payload.speed_text !== undefined) out.speed_text = text(t.speed_text) ?? payload.speed_text;
  if (payload.langs) out.langs = strings(payload.langs, t.langs);
  if (payload.gear) out.gear = strings(payload.gear, t.gear);

  if (payload.sense_notes && isRecord(t.sense_notes)) {
    const notes = t.sense_notes;
    out.sense_notes = Object.fromEntries(
      (Object.keys(SENSES) as SenseKey[]).flatMap((k) => {
        const original = payload.sense_notes?.[k];
        return original === undefined ? [] : [[k, text(notes[k]) ?? original]];
      }),
    );
  }

  for (const key of ID_LISTS) {
    const original = payload[key];
    const list = sameLength(original, t[key]);
    if (original && list) out[key] = original.map((item, i) => text(list[i]) ?? item);
  }

  for (const key of ENTRY_LISTS) if (payload[key]) out[key] = entries(payload[key], t[key]);
  if (payload.actions) out.actions = entries(payload.actions, t.actions);
  return out;
}
