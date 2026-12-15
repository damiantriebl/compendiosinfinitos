/**
 * Contrato del generador de personajes. Lo cumple el servicio de FastAPI + LangChain
 * (`POST {API_URL}/personajes/generar`) y, con `GENERATOR=mock`, el generador falso (`mock.ts`), con el mismo JSON
 * de entrada y salida.
 *
 * Cada lista de opciones guarda solo `id`s en inglés (lo que viaja en el JSON y en el `<select>`). Lo que se
 * muestra sale del diccionario de la página (`dict.characters.options`).
 */
import type { Locale } from "@repo/i18n";
import {
  ABILITY_METHODS, EQUIPMENT_LEVELS, SHEET_GENDER_KEY, type AbilityMethod, type Catalog, type CharacterPayload, type EquipmentLevel,
} from "@repo/rules";

/** Nivel de equipo: decide el equipo común y la receta del tesoro (`lootRecipe` en @repo/rules). */
export { EQUIPMENT_LEVELS, type EquipmentLevel };
/** Cómo se tiran las puntuaciones: estándar (4d6), heroico (7×4d6 sin unos) o compra de puntos. */
export { ABILITY_METHODS, type AbilityMethod };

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
/** Dónde vive: no está en la ficha, orienta la historia y el equipo. */
export const SETTINGS = ["village", "city", "port", "road", "frontier", "underworld"] as const;
/** Cómo recibe al grupo de aventureros: tampoco está en la ficha, es lo primero que necesita quien dirige. */
export const DISPOSITIONS = ["friendly", "helpful", "wary", "indifferent", "greedy", "hostile"] as const;
export const TONES = [
  "everyday",
  "quaint",
  "grim",
  "mysterious",
  "comic",
  "heroic",
  "tragic",
  "sinister",
  "whimsical",
  "melancholic",
  "gritty",
  "warm",
] as const;
/** Largo de la historia: la larga suma la página 3 de la hoja, con la historia completa. */
export const BACKSTORY_LENGTHS = ["short", "medium", "long"] as const;
/** Cuántos tonos se pueden combinar en un pedido. */
export const MAX_TONES = 3;
/** Límites de lo que viaja de la ficha ya cargada. */
const MAX_SHEET_ENTRIES = 300;
const MAX_SHEET_VALUE_LENGTH = 500;

export type CharacterSpecies = (typeof SPECIES_OPTIONS)[number];
export type Profession = (typeof PROFESSIONS)[number];
export type Age = (typeof AGES)[number];
export type Tone = (typeof TONES)[number];
export type Setting = (typeof SETTINGS)[number];
export type Disposition = (typeof DISPOSITIONS)[number];
export type BackstoryLength = (typeof BACKSTORY_LENGTHS)[number];

/** Lo que pide el usuario en el drawer. Todo es opcional: lo que falte lo decide el generador. */
export interface CharacterRequest {
  description?: string;
  /** Ya no se piden en el drawer (se escriben en la ficha); siguen en el contrato para quien llame directo. */
  species?: CharacterSpecies;
  profession?: Profession;
  age?: Age;
  setting?: Setting;
  disposition?: Disposition;
  /** Hasta `MAX_TONES` tonos combinados; vacío o ausente = lo decide el generador. */
  tones?: Tone[];
  /** Equipo común y tesoro tirado en las tablas A–E. Ausente = `basic`. */
  equipment?: EquipmentLevel;
  /** Largo de la historia. Ausente = `medium`. */
  backstory?: BackstoryLength;
  /** Cómo se tiran las puntuaciones. Ausente = `standard`. */
  scoring?: AbilityMethod;
  /**
   * Campos ya cargados en la ficha (clave de la hoja → valor). El generador los respeta y completa el resto:
   * si viene el nombre y el nivel, el personaje se arma alrededor de eso.
   */
  sheet?: Record<string, string | boolean>;
  /** Idioma en el que se escribe la narrativa (aspecto, historia, rasgos, equipo). */
  locale: Locale;
  /** Semilla para reproducir un resultado; si falta, cada generación es distinta. */
  seed?: number;
}

export interface GeneratedCharacter {
  /**
   * JSON compacto: solo lo que no se puede calcular. Se expande con
   * `Character.fromPayload(payload).toSheetValues({ locale })`; el resumen, con `character.summary(locale)`.
   */
  payload: CharacterPayload;
  /** Nombres de los conjuros y dotes que el payload trae por id. El mock no lo manda. */
  catalog?: Catalog;
}

/** En qué anda el generador (`apps/api/agents/routes.py`). La web muestra el texto de cada una mientras espera. */
export type GenerationStage = "thinking" | "writing" | "choosing";

/**
 * Lo que manda `POST /api/characters/generate` como eventos SSE (`event: <tipo>`, `data: <JSON>`), tal cual llega de
 * FastAPI. Termina siempre con `done` o `error`.
 */
export type GenerationWireEvent =
  | { event: "stage"; data: { stage: GenerationStage } }
  /** Lo escrito hasta ahí: una instantánea entera (no un delta), sin validar. `Character.fromPayload` la tolera. */
  | { event: "partial"; data: { payload: Partial<CharacterPayload> } }
  | { event: "done"; data: GeneratedCharacter }
  | { event: "error"; data: { code: string; message: string } };

/** Los eventos ya leídos por el cliente (`stream.ts`): el error viene traducido. */
export type GenerationEvent =
  | { type: "stage"; stage: GenerationStage }
  | { type: "partial"; payload: Partial<CharacterPayload> }
  | { type: "done"; character: GeneratedCharacter }
  /** `status`: el de la ruta cuando falló antes de empezar el stream (401 = sin sesión: se ofrece ingresar). */
  | { type: "error"; error: string; status?: number };

/** Valida lo que llega del formulario: descarta lo que no está en las listas. */
export function normalizeRequest(data: Record<string, unknown>, locale: Locale): CharacterRequest {
  const pick = <T extends string>(options: readonly T[], v: unknown) => options.find((o) => o === v);
  const description = typeof data.description === "string" ? data.description.trim().slice(0, 500) : "";
  return {
    description: description || undefined,
    species: pick(SPECIES_OPTIONS, data.species),
    profession: pick(PROFESSIONS, data.profession),
    age: pick(AGES, data.age),
    setting: pick(SETTINGS, data.setting),
    disposition: pick(DISPOSITIONS, data.disposition),
    tones: normalizeTones(data.tones),
    equipment: pick(EQUIPMENT_LEVELS, data.equipment),
    backstory: pick(BACKSTORY_LENGTHS, data.backstory),
    scoring: pick(ABILITY_METHODS, data.scoring),
    sheet: normalizeSheet(data.sheet),
    locale,
    seed: typeof data.seed === "number" && Number.isFinite(data.seed) ? data.seed : undefined,
  };
}

/**
 * Historia larga o full equipado: la hoja suma la página 3 y el tesoro va en sus recuadros; si no, al final del equipo.
 * Misma regla que `is_extended` en `apps/api/agents/loot.py`.
 */
export function isExtended(equipment: EquipmentLevel = "basic", backstory: BackstoryLength = "medium"): boolean {
  return equipment === "full" || backstory === "long";
}

/** Tonos válidos, sin repetir y como mucho `MAX_TONES`. */
function normalizeTones(value: unknown): Tone[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const tones = [...new Set(value)].filter((v): v is Tone => TONES.includes(v as Tone)).slice(0, MAX_TONES);
  return tones.length ? tones : undefined;
}

/** Solo textos no vacíos (recortados) y casillas marcadas; lo demás no cuenta como "cargado". */
export function filledValues(values: Record<string, unknown>): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === true) out[key] = true;
    else if (typeof value === "string" && value.trim()) out[key] = value.trim();
  }
  return out;
}

/**
 * La hoja no tiene nada escrito: no se puede guardar. El género no cuenta (no está en la hoja impresa, solo lo usa
 * el retrato); borrar todo lo escrito la deja en blanco otra vez.
 */
export function isBlankSheet(values: Record<string, unknown>): boolean {
  return Object.keys(filledValues(values)).every((key) => key === SHEET_GENDER_KEY);
}

function normalizeSheet(value: unknown): Record<string, string | boolean> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(filledValues(value as Record<string, unknown>))
    .slice(0, MAX_SHEET_ENTRIES)
    .map(([k, v]) => [k, typeof v === "string" ? v.slice(0, MAX_SHEET_VALUE_LENGTH) : v] as const);
  return entries.length ? Object.fromEntries(entries) : undefined;
}
