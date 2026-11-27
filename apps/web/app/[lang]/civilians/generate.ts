"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { normalizeRequest, type GenerationResult } from "./contract";
import { generateCivilianMock } from "./mock";

const GENERATION_FAILED: Localized = {
  es: "No se pudo generar el civil. Probá de nuevo.",
  en: "The townsperson couldn't be generated. Please try again.",
  pt: "Não foi possível gerar o civil. Tente de novo.",
};

/**
 * Genera un civil. Es el único punto que cambia cuando exista el servicio real:
 *
 *   const res = await fetch(`${process.env.API_URL}/civiles/generar`, {
 *     method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
 *   });
 *   if (!res.ok) return { ok: false, error: "..." };
 *   return { ok: true, civilian: await res.json() };
 *
 * El idioma llega como argumento: `next/root-params` no funciona en Server Actions.
 */
export async function generateCivilian(data: Record<string, unknown>, locale: Locale): Promise<GenerationResult> {
  const lang = isLocale(locale) ? locale : "es";
  const request = normalizeRequest(data, lang);
  // Simula la latencia de un modelo para que la interfaz ya contemple la espera.
  await new Promise((r) => setTimeout(r, 900));
  try {
    return { ok: true, civilian: generateCivilianMock(request) };
  } catch {
    return { ok: false, error: translate(GENERATION_FAILED, lang) };
  }
}
