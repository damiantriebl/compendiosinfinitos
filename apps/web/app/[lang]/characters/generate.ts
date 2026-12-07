"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { getAccount } from "../../../lib/account";
import { ApiUnreachable, apiFetch } from "../../../lib/api";
import { AuthUnreachable, getApiToken } from "../../../lib/auth/server";
import { API_DOWN, SIGN_IN_REQUIRED, apiErrorMessage } from "./api-errors";
import { normalizeRequest, type GeneratedCharacter, type GenerationResult } from "./contract";
import { generateCharacterMock } from "./mock";

const GENERATION_FAILED: Localized = {
  es: "No se pudo generar el personaje. Probá de nuevo.",
  en: "The character couldn't be generated. Please try again.",
  pt: "Não foi possível gerar o personagem. Tente de novo.",
};

/** Más que el corte de la API (80 s): si el modelo tarda, corta FastAPI y devuelve la planilla. */
const GENERATION_TIMEOUT_MS = 90_000;

/**
 * Genera un personaje con `POST /personajes/generar`. Pide sesión: generar gasta tokens del modelo y la API lleva un
 * cupo diario por usuario (3 en el plan free, 50 en pro; `apps/api/accounts`). `apiErrorMessage` traduce el 401, el
 * 429 (cupo agotado, con cuándo se renueva) y el 502 (el modelo falló; la planilla ya se devolvió).
 *
 * El pedido incluye `sheet`: lo que ya estaba cargado en la ficha. El servicio lo usa en el prompt, y el cliente igual
 * lo vuelve a poner encima del resultado.
 *
 * Con `GENERATOR=mock` usa el generador falso (`mock.ts`): lo usan los tests de Playwright para no gastar cupo.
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

  if (process.env.GENERATOR === "mock") {
    // Simula la latencia de un modelo para que la interfaz ya contemple la espera.
    await new Promise((r) => setTimeout(r, 900));
    try {
      return { ok: true, character: generateCharacterMock(request) };
    } catch {
      return { ok: false, error: translate(GENERATION_FAILED, lang) };
    }
  }

  let res: Response;
  try {
    res = await apiFetch(
      "/personajes/generar",
      { method: "POST", body: JSON.stringify(request) },
      { timeoutMs: GENERATION_TIMEOUT_MS },
    );
  } catch (error) {
    if (error instanceof ApiUnreachable) return { ok: false, error: translate(API_DOWN, lang) };
    throw error;
  }
  if (!res.ok) {
    if (process.env.NODE_ENV !== "production") console.warn("[characters] generation failed:", res.status);
    return { ok: false, error: await apiErrorMessage(res, GENERATION_FAILED, lang) };
  }
  return { ok: true, character: (await res.json()) as GeneratedCharacter };
}

/** Lo que muestra el panel bajo el botón. `null` sin sesión o si la API no responde: no se muestra nada. */
export type Quota = { remaining: number; limit: number } | null;

export async function fetchQuota(): Promise<Quota> {
  const account = await getAccount();
  if (!account.ok) return null;
  return { remaining: account.data.remaining_today, limit: account.data.daily_limit };
}
