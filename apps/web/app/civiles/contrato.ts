/**
 * Contrato del generador de civiles. Hoy lo cumple un mock (`mock.ts`); más adelante lo va a cumplir el
 * servicio de FastAPI + LangChain (`POST {API_URL}/civiles/generar`) con este mismo JSON de entrada y salida.
 */
import type { FichaCivilApi } from "@repo/reglas";

export const ESPECIES = ["Humano", "Elfo", "Enano", "Mediano", "Gnomo", "Orco", "Tiefling", "Dracónido"] as const;
export const OFICIOS = [
  "Herrería",
  "Posada",
  "Guardia",
  "Granja",
  "Comercio",
  "Templo",
  "Escribanía",
  "Puerto",
  "Juglaría",
  "Curandería",
] as const;
export const EDADES = ["Joven", "Adulto", "Anciano"] as const;
export const TONOS = ["Cotidiano", "Pintoresco", "Sombrío", "Misterioso"] as const;

export type Especie = (typeof ESPECIES)[number];
export type Oficio = (typeof OFICIOS)[number];
export type Edad = (typeof EDADES)[number];
export type Tono = (typeof TONOS)[number];

/** Lo que pide el usuario en el drawer. Todo es opcional: lo que falte lo decide el generador. */
export interface EntradaCivil {
  descripcion?: string;
  especie?: Especie;
  oficio?: Oficio;
  edad?: Edad;
  tono?: Tono;
  /** Semilla para reproducir un resultado; si falta, cada generación es distinta. */
  semilla?: number;
}

export interface CivilGenerado {
  /** Ficha compacta: solo lo que no se puede calcular. Se expande con `FichaCivil.desdeApi(ficha).aHoja()`. */
  ficha: FichaCivilApi;
  /** Una línea para mostrar después de generar. */
  resumen: string;
}

export type ResultadoGeneracion = { ok: true; civil: CivilGenerado } | { ok: false; error: string };

/** Valida lo que llega del formulario: descarta lo que no está en las listas. */
export function normalizarEntrada(datos: Record<string, unknown>): EntradaCivil {
  const de = <T extends string>(lista: readonly T[], v: unknown) =>
    typeof v === "string" && (lista as readonly string[]).includes(v) ? (v as T) : undefined;
  const descripcion = typeof datos.descripcion === "string" ? datos.descripcion.trim().slice(0, 500) : "";
  return {
    descripcion: descripcion || undefined,
    especie: de(ESPECIES, datos.especie),
    oficio: de(OFICIOS, datos.oficio),
    edad: de(EDADES, datos.edad),
    tono: de(TONOS, datos.tono),
    semilla: typeof datos.semilla === "number" && Number.isFinite(datos.semilla) ? datos.semilla : undefined,
  };
}
