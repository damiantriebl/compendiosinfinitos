/**
 * Proxy de Neon Auth: el cliente habla con `/api/auth/*` y esto lo reenvía al servidor de Auth del branch, poniendo
 * las cookies de sesión en nuestro dominio. `proxy.ts` excluye `/api`, así que el i18n no lo toca.
 *
 * Los handlers se resuelven en cada llamada (no al importar) por lo mismo que la instancia de Auth es perezosa.
 */
import { authRoute } from "../../../../lib/auth/server";

export const GET = authRoute("GET");
export const POST = authRoute("POST");
export const PUT = authRoute("PUT");
export const PATCH = authRoute("PATCH");
export const DELETE = authRoute("DELETE");
