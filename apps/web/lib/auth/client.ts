"use client";

import { createAuthClient } from "@neon/auth/next";

/**
 * Cliente de Neon Auth para el navegador: habla con `/api/auth/*` (el proxy de `app/api/auth`).
 *
 * No se exporta: afuera salen solo hooks con tipos chicos, así el resto de la app no depende de la forma del SDK.
 */
const authClient = createAuthClient();

/**
 * `true` si hay sesión. Mientras carga, `false`. Se lee una vez por carga de página: ingresar y cerrar sesión terminan
 * con una recarga completa (`sign-in/actions.ts`), así que no hace falta volver a pedirla.
 */
export function useSignedIn(): boolean {
  const { data } = authClient.useSession();
  return Boolean(data?.user);
}
