"use server";

import { normalizarEntrada, type ResultadoGeneracion } from "./contrato";
import { generarCivilMock } from "./mock";

/**
 * Genera un civil. Es el único punto que cambia cuando exista el servicio real:
 *
 *   const res = await fetch(`${process.env.API_URL}/civiles/generar`, {
 *     method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entrada),
 *   });
 *   if (!res.ok) return { ok: false, error: "..." };
 *   return { ok: true, civil: await res.json() };
 */
export async function generarCivil(datos: Record<string, unknown>): Promise<ResultadoGeneracion> {
  const entrada = normalizarEntrada(datos);
  // Simula la latencia de un modelo para que la interfaz ya contemple la espera.
  await new Promise((r) => setTimeout(r, 900));
  try {
    return { ok: true, civil: generarCivilMock(entrada) };
  } catch {
    return { ok: false, error: "No se pudo generar el civil. Probá de nuevo." };
  }
}
