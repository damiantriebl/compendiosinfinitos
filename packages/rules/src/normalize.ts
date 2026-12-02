import { DEFAULT_LOCALE, type Locale, type Localized } from "@repo/i18n";
import { localePreference } from "./format";
import {
  ABILITIES, ABILITY_INFO, ALIGNMENTS, SIZES, SKILLS, SKILL_LIST,
  type Ability, type Alignment, type Size, type Skill,
} from "./tables";

export class PayloadError extends Error {
  override name = "PayloadError";
}

/** Sin tildes, minúsculas, solo letras/números/barra: "Juego de Manos" → "juegodemanos", "light_hammer" → "lighthammer". */
export const normalizeKey = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9/]/g, "");

export const withSign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/**
 * Busca la clave de `ids` cuyo texto coincide con `raw`, con esta precedencia:
 * 1. el id (inglés) tal cual;
 * 2. los textos en el idioma pedido;
 * 3. los textos en el resto de los idiomas, en el orden de `LOCALES` (es, en, pt).
 * Así "Mago" es wizard en cualquier idioma, y si un texto significara cosas distintas en dos idiomas,
 * gana el del idioma pedido.
 */
function lookup<K extends string>(
  ids: readonly K[],
  texts: (id: K) => readonly (Localized | undefined)[],
  raw: unknown,
  locale: Locale,
  extraIds: (id: K) => readonly string[] = () => [],
): K | undefined {
  if (typeof raw !== "string") return undefined;
  const wanted = normalizeKey(raw);
  if (!wanted) return undefined;
  const byId = ids.find((k) => [k, ...extraIds(k)].some((x) => normalizeKey(x) === wanted));
  if (byId) return byId;
  for (const l of localePreference(locale)) {
    const hit = ids.find((k) => texts(k).some((text) => text != null && normalizeKey(text[l]) === wanted));
    if (hit) return hit;
  }
  return undefined;
}

/** Acepta un objeto o un string JSON (lo que devuelva el modelo o el fetch). */
export function asObject(raw: unknown): Record<string, unknown> {
  let value = raw;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { throw new PayloadError("El JSON de la ficha no es válido."); }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new PayloadError("Se esperaba un objeto.");
  return value as Record<string, unknown>;
}

export function asText(raw: unknown, max = 2000): string | undefined {
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().slice(0, max);
  return t || undefined;
}

/** Lista de strings: acepta array, "a, b; c" o un valor suelto. Sin vacíos ni duplicados. */
export function asList(raw: unknown): string[] {
  if (raw == null) return [];
  const items = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[,;\n]/) : [raw];
  const clean = items
    .filter((x): x is string | number => typeof x === "string" || typeof x === "number")
    .map((x) => String(x).trim())
    .filter(Boolean);
  return [...new Set(clean)];
}

export function asInt(raw: unknown, min: number, max: number, fallback: number, field: string, warnings: string[]): number {
  if (raw == null || raw === "") return fallback;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) {
    warnings.push(`${field}: «${String(raw)}» no es un número; queda en ${fallback}.`);
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, n));
  if (clamped !== n) warnings.push(`${field}: ${n} fuera de rango; queda en ${clamped}.`);
  return clamped;
}

/**
 * Busca el id de una tabla por id o por `name` en cualquiera de los tres idiomas, sin importar tildes,
 * mayúsculas ni separadores: "Daga", "dagger", "Adaga", "paladin", "Paladín", "light hammer".
 * Precedencia: id > nombre en `locale` > nombre en los demás idiomas (ver `lookup`).
 */
export function findId<K extends string>(
  table: Readonly<Record<K, { readonly name: Localized }>>,
  raw: unknown,
  locale: Locale = DEFAULT_LOCALE,
): K | undefined {
  return lookup(Object.keys(table) as K[], (k) => [table[k].name], raw, locale);
}

/** Un atributo suelto: acrónimo ("STR"), nombre o abreviatura en cualquier idioma ("fuerza", "Strength", "FUE", "FOR"). */
export function readAbility(raw: unknown, locale: Locale = DEFAULT_LOCALE): Ability | undefined {
  return lookup(ABILITIES, (a) => [ABILITY_INFO[a].name, ABILITY_INFO[a].abbr], raw, locale);
}

/** Puntuaciones: { STR: 10, … } (acepta "fuerza", "strength", "Fue") o un array de 6 en orden STR…CHA. Obligatorias, 1–30. */
export function readAbilities(raw: unknown, warnings: string[], locale: Locale = DEFAULT_LOCALE): Record<Ability, number> {
  const values: Partial<Record<Ability, number>> = {};
  if (Array.isArray(raw)) {
    if (raw.length !== 6) throw new PayloadError("ab: se esperaban 6 valores.");
    ABILITIES.forEach((a, i) => (values[a] = Number(raw[i])));
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      const a = readAbility(k, locale);
      if (a) values[a] = Number(v);
      else warnings.push(`ab: atributo desconocido «${k}».`);
    }
  }
  const missing = ABILITIES.filter((a) => !Number.isFinite(values[a]));
  if (missing.length) throw new PayloadError(`ab: faltan ${missing.join(", ")}.`);
  const out = {} as Record<Ability, number>;
  for (const a of ABILITIES) out[a] = asInt(values[a], 1, 30, 10, `ab.${a}`, warnings);
  return out;
}

/** Una pericia por acrónimo, clave de hoja o nombre en cualquier idioma ("PER", "perception", "Percepción", "Percepção"). */
export function readSkill(raw: unknown, locale: Locale = DEFAULT_LOCALE): Skill | undefined {
  return lookup(SKILL_LIST, (s) => [SKILLS[s].name], raw, locale, (s) => [SKILLS[s].key]);
}

/** Pericias por acrónimo o nombre en cualquier idioma. Ignora y avisa las desconocidas. */
export function readSkills(raw: unknown, field: string, warnings: string[], locale: Locale = DEFAULT_LOCALE): Skill[] {
  const out = new Set<Skill>();
  for (const item of asList(raw)) {
    const s = readSkill(item, locale);
    if (s) out.add(s);
    else warnings.push(`${field}: pericia desconocida «${item}».`);
  }
  return [...out];
}

export function readAbilityList(raw: unknown, field: string, warnings: string[], locale: Locale = DEFAULT_LOCALE): Ability[] {
  const out = new Set<Ability>();
  for (const item of asList(raw)) {
    const a = readAbility(item, locale);
    if (a) out.add(a);
    else warnings.push(`${field}: atributo desconocido «${item}».`);
  }
  return [...out];
}

/** "2d6" → { count: 2, sides: 6 }. */
export function readDice(raw: unknown): { count: number; sides: number } | undefined {
  if (typeof raw !== "string") return undefined;
  const m = /^\s*(\d{1,2})\s*d\s*(\d{1,3})\s*$/i.exec(raw);
  return m ? { count: Number(m[1]), sides: Number(m[2]) } : undefined;
}

/** Promedio de una tirada, redondeado hacia abajo como en los bloques oficiales. */
export const average = (count: number, sides: number, mod = 0) => Math.floor((count * (sides + 1)) / 2) + mod;

/** Alineamiento por id ("LN") o nombre en cualquier idioma ("legal neutral", "Lawful Neutral", "Leal e Neutro"). */
export function readAlignment(raw: unknown, locale: Locale = DEFAULT_LOCALE): Alignment | undefined {
  if (typeof raw !== "string") return undefined;
  const id = raw.trim().toUpperCase();
  if (id in ALIGNMENTS) return id as Alignment;
  return findId(ALIGNMENTS, raw, locale);
}

/**
 * Tamaño por id ("L"), nombre en cualquier idioma ("Grande", "Large") o abreviatura de la hoja que no choque
 * con un id ("D", "P", "E", "Ga", "Mi", "Im"). El id gana siempre: "G" es Gargantuesco (id), no la abreviatura
 * de Grande en español y portugués.
 */
export function readSize(raw: unknown, locale: Locale = DEFAULT_LOCALE): Size | undefined {
  if (typeof raw !== "string") return undefined;
  const id = raw.trim().toUpperCase();
  if (id in SIZES) return id as Size;
  return lookup(Object.keys(SIZES) as Size[], (k) => [SIZES[k].name, SIZES[k].abbr], raw, locale);
}
