"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { normalizeRequest, type GenerationResult } from "./contract";
import { generateCharacterMock } from "./mock";

const GENERATION_FAILED: Localized = {
  es: "No se pudo generar el personaje. Probá de nuevo.",
  en: "The character couldn't be generated. Please try again.",
  pt: "Não foi possível gerar o personagem. Tente de novo.",
};

/**
 * Genera un personaje. Es el único punto que cambia cuando exista el servicio real:
 *
 *   const res = await fetch(`${process.env.API_URL}/personajes/generar`, {
 *     method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
 *   });
 *   if (!res.ok) return { ok: false, error: "..." };
 *   return { ok: true, character: await res.json() };
 *
 * El pedido incluye `sheet`: lo que ya estaba cargado en la ficha. El servicio real lo usa en el prompt para
 * armar el personaje alrededor de eso; el mock lo ignora, y el cliente igual lo vuelve a poner encima del resultado.
 *
 * El idioma llega como argumento: `next/root-params` no funciona en Server Actions.
 */
export async function generateCharacter(data: Record<string, unknown>, locale: Locale): Promise<GenerationResult> {
  const lang = isLocale(locale) ? locale : "es";
  const request = normalizeRequest(data, lang);
  // Simula la latencia de un modelo para que la interfaz ya contemple la espera.
  await new Promise((r) => setTimeout(r, 900));
  try {
    return { ok: true, character: generateCharacterMock(request) };
  } catch {
    return { ok: false, error: translate(GENERATION_FAILED, lang) };
  }
}
