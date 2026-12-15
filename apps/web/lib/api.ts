/**
 * Llamadas del servidor de Next a FastAPI. La URL de la API y el JWT nunca llegan al navegador: esto solo se usa
 * desde Server Actions, Server Components y Route Handlers.
 */
import { AuthUnreachable, getApiToken } from "./auth/server";

/** La API (o Neon Auth) no respondió: hay que mostrar "probá de nuevo", no "iniciá sesión". */
export class ApiUnreachable extends Error {}

export interface ApiFetchOptions {
  /** Corte del pedido, incluida la lectura del cuerpo (si es un stream, cuenta hasta el final). Por defecto, 15 s. */
  timeoutMs?: number;
  /**
   * Sin sesión, para rutas públicas (`/compartidos/{token}`): no se pide el JWT, así la página anda aunque Neon Auth
   * esté caído.
   */
  anonymous?: boolean;
}

/**
 * `fetch` a `${API_URL}${path}` con la sesión del usuario como `Authorization: Bearer <jwt>`. Sin sesión, el pedido
 * sale igual y la API responde 401: así hay un solo lugar que decide qué rutas piden cuenta.
 */
export async function apiFetch(path: string, init: RequestInit = {}, { timeoutMs = 15_000, anonymous = false }: ApiFetchOptions = {}): Promise<Response> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new ApiUnreachable("Falta API_URL");

  let token: string | null = null;
  if (!anonymous) {
    try {
      token = await getApiToken();
    } catch (error) {
      if (error instanceof AuthUnreachable) throw new ApiUnreachable(error.message, { cause: error });
      throw error;
    }
  }

  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  // Neon puede tardar en despertar: más que eso es que la API está caída. Si quien llama pasa su propia señal (p. ej.
  // la del pedido del navegador, para cortar un stream cuando se va), corta la primera de las dos.
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  try {
    return await fetch(`${apiUrl}${path}`, { ...init, headers, cache: "no-store", signal });
  } catch (error) {
    throw new ApiUnreachable(`La API no respondió en ${path}`, { cause: error });
  }
}
