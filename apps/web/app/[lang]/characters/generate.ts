"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { AuthUnreachable, getApiToken } from "../../../lib/auth/server";
import { API_DOWN, SIGN_IN_REQUIRED } from "./api-errors";
import { normalizeRequest, type GenerationResult } from "./contract";
import { generateCharacterMock } from "./mock";

const GENERATION_FAILED: Localized = {
  es: "No se pudo generar el personaje. Probá de nuevo.",
  en: "The character couldn't be generated. Please try again.",
  pt: "Não foi possível gerar o personagem. Tente de novo.",
};

/**
 * Genera un personaje. Pide sesión: generar gasta tokens del modelo y la API lleva un cupo diario por usuario
 * (3 en el plan free, 50 en pro; `apps/api/accounts`). Es el único punto que cambia cuando exista el servicio real:
 *
 *   const res = await apiFetch("/personajes/generar", { method: "POST", body: JSON.stringify(request) });
 *   if (!res.ok) return { ok: false, error: await apiErrorMessage(res, GENERATION_FAILED, lang) };
 *   return { ok: true, character: await res.json() };
 *
 * `apiErrorMessage` ya traduce el 401 (sin sesión) y el 429 (cupo agotado, con cuándo se renueva).
 *
 * El pedido incluye `sheet`: lo que ya estaba cargado en la ficha. El servicio real lo usa en el prompt para
 * armar el personaje alrededor de eso; el mock lo ignora, y el cliente igual lo vuelve a poner encima del resultado.
 *
 * El idioma llega como argumento: `next/root-params` no funciona en Server Actions.
 */
export async function generateCharacter(data: Record<string, unknown>, locale: Locale): Promise<GenerationResult> {
  const lang = isLocale(locale) ? locale : "es";
  try {
    if (!(await getApiToken())) return { ok: false, error: translate(SIGN_IN_REQUIRED, lang) };
  } catch (error) {
    if (error instanceof AuthUnreachable) return { ok: false, error: translate(API_DOWN, lang) };
    throw error;
  }
  const request = normalizeRequest(data, lang);
  // Simula la latencia de un modelo para que la interfaz ya contemple la espera.
  await new Promise((r) => setTimeout(r, 900));
  try {
    return { ok: true, character: generateCharacterMock(request) };
  } catch {
    return { ok: false, error: translate(GENERATION_FAILED, lang) };
  }
}
