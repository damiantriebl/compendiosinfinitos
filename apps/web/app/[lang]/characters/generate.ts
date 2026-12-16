"use server";

import { getAccount } from "../../../lib/account";

/*
 * Generar un personaje ya no es una Server Action: una acción devuelve un solo valor al final, y la hoja se llena
 * mientras el modelo escribe. Ver `app/api/characters/generate/route.ts` y `stream.ts`.
 */

/** Lo que muestra el panel bajo el botón. `null` sin sesión, sin tope o si la API no responde: no se muestra nada. */
export type Quota = { remaining: number; limit: number } | null;

export async function fetchQuota(): Promise<Quota> {
  const account = await getAccount();
  if (!account.ok) return null;
  const { remaining_today: remaining, daily_limit: limit } = account.data;
  return remaining === null || limit === null ? null : { remaining, limit };
}
