/**
 * Contrato del generador de civiles. Hoy lo cumple un mock (`mock.ts`); más adelante lo va a cumplir el
 * servicio de FastAPI + LangChain (`POST {API_URL}/civiles/generar`) con este mismo JSON de entrada y salida.
 *
 * Cada lista de opciones guarda solo `id`s en inglés (lo que viaja en el JSON y en el `<select>`). Lo que se
 * muestra sale del diccionario de la página (`dict.civilians.options`).
 */
import type { Locale } from "@repo/i18n";
import type { CivilianPayload } from "@repo/rules";

export const SPECIES_OPTIONS = ["human", "elf", "dwarf", "halfling", "gnome", "orc", "tiefling", "dragonborn"] as const;
export const PROFESSIONS = [
  "blacksmith",
  "innkeeper",
  "guard",
  "farmer",
  "merchant",
  "priest",
  "scribe",
  "sailor",
  "minstrel",
  "healer",
] as const;
export const AGES = ["young", "adult", "elder"] as const;
export const TONES = ["everyday", "quaint", "grim", "mysterious"] as const;

export type CivilianSpecies = (typeof SPECIES_OPTIONS)[number];
export type Profession = (typeof PROFESSIONS)[number];
export type Age = (typeof AGES)[number];
export type Tone = (typeof TONES)[number];

/** Lo que pide el usuario en el drawer. Todo es opcional: lo que falte lo decide el generador. */
export interface CivilianRequest {
  description?: string;
  species?: CivilianSpecies;
  profession?: Profession;
  age?: Age;
  tone?: Tone;
  /** Idioma en el que se escribe la narrativa (aspecto, historia, rasgos, equipo). */
  locale: Locale;
  /** Semilla para reproducir un resultado; si falta, cada generación es distinta. */
  seed?: number;
}

export interface GeneratedCivilian {
  /**
   * JSON compacto: solo lo que no se puede calcular. Se expande con
   * `Civilian.fromPayload(payload).toSheetValues({ locale })`; el resumen, con `civilian.summary(locale)`.
   */
  payload: CivilianPayload;
}

export type GenerationResult = { ok: true; civilian: GeneratedCivilian } | { ok: false; error: string };

/** Valida lo que llega del formulario: descarta lo que no está en las listas. */
export function normalizeRequest(data: Record<string, unknown>, locale: Locale): CivilianRequest {
  const pick = <T extends string>(options: readonly T[], v: unknown) => options.find((o) => o === v);
  const description = typeof data.description === "string" ? data.description.trim().slice(0, 500) : "";
  return {
    description: description || undefined,
    species: pick(SPECIES_OPTIONS, data.species),
    profession: pick(PROFESSIONS, data.profession),
    age: pick(AGES, data.age),
    tone: pick(TONES, data.tone),
    locale,
    seed: typeof data.seed === "number" && Number.isFinite(data.seed) ? data.seed : undefined,
  };
}
