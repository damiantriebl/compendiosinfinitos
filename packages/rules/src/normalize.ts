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

/** Atributo por acrónimo inglés, abreviatura española o nombre en cualquiera de los dos idiomas. */
const BY_ABILITY = new Map<string, Ability>(
  ABILITIES.flatMap((a) =>
    [a, ABILITY_INFO[a].abbr, ABILITY_INFO[a].name, ABILITY_INFO[a].en].map((s) => [normalizeKey(s), a] as const),
  ),
);
/** Pericia por acrónimo, nombre en español, nombre en inglés o clave de hoja. */
const BY_SKILL = new Map<string, Skill>(
  SKILL_LIST.flatMap((s) =>
    [s, SKILLS[s].name, SKILLS[s].en, SKILLS[s].key].map((k) => [normalizeKey(k), s] as const),
  ),
);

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
 * Busca el id de una tabla por id o por `name` (y `en` si la entrada lo tiene), sin importar tildes,
 * mayúsculas ni separadores: "Daga", "dagger", "paladin", "Paladín", "light hammer".
 */
export function findId<K extends string>(table: Record<K, { name: string; en?: string }>, raw: unknown): K | undefined {
  if (typeof raw !== "string") return undefined;
  const wanted = normalizeKey(raw);
  if (!wanted) return undefined;
  return (Object.keys(table) as K[]).find((k) => {
    const entry = table[k];
    return normalizeKey(k) === wanted || normalizeKey(entry.name) === wanted || (entry.en != null && normalizeKey(entry.en) === wanted);
  });
}

/** Un atributo suelto ("STR", "fuerza", "Strength", "FUE"). */
export function readAbility(raw: unknown): Ability | undefined {
  return typeof raw === "string" ? BY_ABILITY.get(normalizeKey(raw)) : undefined;
}

/** Puntuaciones: { STR: 10, … } (acepta "fuerza", "strength", "Fue") o un array de 6 en orden STR…CHA. Obligatorias, 1–30. */
export function readAbilities(raw: unknown, warnings: string[]): Record<Ability, number> {
  const values: Partial<Record<Ability, number>> = {};
  if (Array.isArray(raw)) {
    if (raw.length !== 6) throw new PayloadError("ab: se esperaban 6 valores.");
    ABILITIES.forEach((a, i) => (values[a] = Number(raw[i])));
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      const a = readAbility(k);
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

/** Pericias por acrónimo o nombre ("PER", "percepcion", "Percepción", "perception"). Ignora y avisa las desconocidas. */
export function readSkills(raw: unknown, field: string, warnings: string[]): Skill[] {
  const out = new Set<Skill>();
  for (const item of asList(raw)) {
    const s = BY_SKILL.get(normalizeKey(item));
    if (s) out.add(s);
    else warnings.push(`${field}: pericia desconocida «${item}».`);
  }
  return [...out];
}

export function readAbilityList(raw: unknown, field: string, warnings: string[]): Ability[] {
  const out = new Set<Ability>();
  for (const item of asList(raw)) {
    const a = readAbility(item);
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

/** Alineamiento por id ("LN") o nombre ("legal neutral"). */
export function readAlignment(raw: unknown): Alignment | undefined {
  if (typeof raw !== "string") return undefined;
  const id = raw.trim().toUpperCase();
  if (id in ALIGNMENTS) return id as Alignment;
  return findId(ALIGNMENTS, raw);
}

/**
 * Tamaño por id ("L"), nombre ("Grande") o abreviatura española que no choque con un id ("D", "P", "E", "Ga").
 * Ojo: "G" es el id de Gargantuesco, no la abreviatura de Grande.
 */
export function readSize(raw: unknown): Size | undefined {
  if (typeof raw !== "string") return undefined;
  const id = raw.trim().toUpperCase();
  if (id in SIZES) return id as Size;
  const n = normalizeKey(raw);
  return findId(SIZES, raw) ?? (Object.keys(SIZES) as Size[]).find((k) => normalizeKey(SIZES[k].abbr) === n);
}
