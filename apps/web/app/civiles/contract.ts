/**
 * Contrato del generador de civiles. Hoy lo cumple un mock (`mock.ts`); más adelante lo va a cumplir el
 * servicio de FastAPI + LangChain (`POST {API_URL}/civiles/generar`) con este mismo JSON de entrada y salida.
 *
 * Cada lista de opciones guarda un `id` en inglés (lo que viaja en el JSON y en el `<select>`) y un `label`
 * en español (lo que se muestra).
 */
import type { CivilianPayload } from "@repo/rules";

export const SPECIES_OPTIONS = [
  { id: "human", label: "Humano" },
  { id: "elf", label: "Elfo" },
  { id: "dwarf", label: "Enano" },
  { id: "halfling", label: "Mediano" },
  { id: "gnome", label: "Gnomo" },
  { id: "orc", label: "Orco" },
  { id: "tiefling", label: "Tiefling" },
  { id: "dragonborn", label: "Dracónido" },
] as const;
export const PROFESSIONS = [
  { id: "blacksmith", label: "Herrería" },
  { id: "innkeeper", label: "Posada" },
  { id: "guard", label: "Guardia" },
  { id: "farmer", label: "Granja" },
  { id: "merchant", label: "Comercio" },
  { id: "priest", label: "Templo" },
  { id: "scribe", label: "Escribanía" },
  { id: "sailor", label: "Puerto" },
  { id: "minstrel", label: "Juglaría" },
  { id: "healer", label: "Curandería" },
] as const;
export const AGES = [
  { id: "young", label: "Joven" },
  { id: "adult", label: "Adulto" },
  { id: "elder", label: "Anciano" },
] as const;
export const TONES = [
  { id: "everyday", label: "Cotidiano" },
  { id: "quaint", label: "Pintoresco" },
  { id: "grim", label: "Sombrío" },
  { id: "mysterious", label: "Misterioso" },
] as const;

/** Opción de una lista: `id` para el código, `label` para la interfaz. */
export interface Option<T extends string = string> {
  readonly id: T;
  readonly label: string;
}

export type CivilianSpecies = (typeof SPECIES_OPTIONS)[number]["id"];
export type Profession = (typeof PROFESSIONS)[number]["id"];
export type Age = (typeof AGES)[number]["id"];
export type Tone = (typeof TONES)[number]["id"];

/** Texto que se muestra para un `id` de una lista de opciones. */
export function labelOf<T extends string>(options: readonly Option<T>[], id: T): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

/** Lo que pide el usuario en el drawer. Todo es opcional: lo que falte lo decide el generador. */
export interface CivilianRequest {
  description?: string;
  species?: CivilianSpecies;
  profession?: Profession;
  age?: Age;
  tone?: Tone;
  /** Semilla para reproducir un resultado; si falta, cada generación es distinta. */
  seed?: number;
}

export interface GeneratedCivilian {
  /** JSON compacto: solo lo que no se puede calcular. Se expande con `Civilian.fromPayload(payload).toSheetValues()`. */
  payload: CivilianPayload;
  /** Una línea para mostrar después de generar. */
  summary: string;
}

export type GenerationResult = { ok: true; civilian: GeneratedCivilian } | { ok: false; error: string };

/** Valida lo que llega del formulario: descarta lo que no está en las listas. */
export function normalizeRequest(data: Record<string, unknown>): CivilianRequest {
  const pick = <T extends string>(options: readonly Option<T>[], v: unknown) =>
    options.find((o) => o.id === v)?.id;
  const description = typeof data.description === "string" ? data.description.trim().slice(0, 500) : "";
  return {
    description: description || undefined,
    species: pick(SPECIES_OPTIONS, data.species),
    profession: pick(PROFESSIONS, data.profession),
    age: pick(AGES, data.age),
    tone: pick(TONES, data.tone),
    seed: typeof data.seed === "number" && Number.isFinite(data.seed) ? data.seed : undefined,
  };
}
