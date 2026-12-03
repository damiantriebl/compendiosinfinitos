/**
 * Llamadas del servidor de Next a FastAPI. La URL de la API y el JWT nunca llegan al navegador: esto solo se usa
 * desde Server Actions y Server Components.
 */
import { AuthUnreachable, getApiToken } from "./auth/server";

/** La API (o Neon Auth) no respondió: hay que mostrar "probá de nuevo", no "iniciá sesión". */
export class ApiUnreachable extends Error {}

/**
 * `fetch` a `${API_URL}${path}` con la sesión del usuario como `Authorization: Bearer <jwt>`. Sin sesión, el pedido
 * sale igual y la API responde 401: así hay un solo lugar que decide qué rutas piden cuenta.
 */
export async function apiFetch(path: string, init: RequestInit = {}, timeoutMs = 15_000): Promise<Response> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new ApiUnreachable("Falta API_URL");

  let token: string | null;
  try {
    token = await getApiToken();
  } catch (error) {
    if (error instanceof AuthUnreachable) throw new ApiUnreachable(error.message, { cause: error });
    throw error;
  }

  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  try {
    return await fetch(`${apiUrl}${path}`, {
      ...init,
      headers,
      cache: "no-store",
      // Neon puede tardar en despertar: más que eso es que la API está caída.
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new ApiUnreachable(`La API no respondió en ${path}`, { cause: error });
  }
}
