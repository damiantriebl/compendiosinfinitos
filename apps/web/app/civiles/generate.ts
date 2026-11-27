"use server";

import { normalizeRequest, type GenerationResult } from "./contract";
import { generateCivilianMock } from "./mock";

/**
 * Genera un civil. Es el único punto que cambia cuando exista el servicio real:
 *
 *   const res = await fetch(`${process.env.API_URL}/civiles/generar`, {
 *     method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
 *   });
 *   if (!res.ok) return { ok: false, error: "..." };
 *   return { ok: true, civilian: await res.json() };
 */
export async function generateCivilian(data: Record<string, unknown>): Promise<GenerationResult> {
  const request = normalizeRequest(data);
  // Simula la latencia de un modelo para que la interfaz ya contemple la espera.
  await new Promise((r) => setTimeout(r, 900));
  try {
    return { ok: true, civilian: generateCivilianMock(request) };
  } catch {
    return { ok: false, error: "No se pudo generar el civil. Probá de nuevo." };
  }
}
