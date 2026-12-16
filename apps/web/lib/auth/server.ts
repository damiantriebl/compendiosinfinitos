/**
 * Neon Auth del lado del servidor (Server Components, Server Actions y Route Handlers).
 *
 * Better Auth maneja dos tokens distintos:
 * - la cookie `session_token`, opaca, que solo entiende el servidor de Neon Auth;
 * - un JWT EdDSA de 15 minutos (`GET <NEON_AUTH_BASE_URL>/token`), pensado para backends que no pueden consultar al
 *   servidor de Auth. Es el que verifica FastAPI (`apps/api/auth/tokens.py`).
 *
 * `session.token` de `getSession()` es el opaco: mandarlo a la API da 401. Por eso `getApiToken` pide el JWT.
 */
import { createNeonAuth } from "@neon/auth/next/server";
import { headers } from "next/headers";
import { connection } from "next/server";

type NeonAuth = ReturnType<typeof createNeonAuth>;

/** Nombre de la cookie de sesión que escribe el SDK (`__Secure-` también vale en localhost). */
const SESSION_COOKIE = "__Secure-neon-auth.session_token";

let instance: NeonAuth | undefined;

function requireEnv(name: "NEON_AUTH_BASE_URL" | "NEON_AUTH_COOKIE_SECRET"): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name}: ver docs/deployment.md.`);
  return value;
}

/**
 * La instancia de Neon Auth, creada la primera vez que se usa. No se crea al importar: `createNeonAuth` valida la
 * configuración y tira sin las variables, y `next build` importa los módulos aunque no los ejecute (en CI no están).
 *
 * No se exporta: afuera salen funciones chicas con tipos propios, así el resto de la app no depende del SDK y
 * cambiar de proveedor toca solo `lib/auth`.
 */
function getAuth(): NeonAuth {
  instance ??= createNeonAuth({
    baseUrl: requireEnv("NEON_AUTH_BASE_URL"),
    cookies: { secret: requireEnv("NEON_AUTH_COOKIE_SECRET") },
  });
  return instance;
}

type RouteContext = { params: Promise<{ path: string[] }> };
type RouteHandler = (request: Request, context: RouteContext) => Promise<Response>;
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Handler del proxy `/api/auth/*` para un método HTTP. */
export function authRoute(method: Method): RouteHandler {
  return (request, context) => (getAuth().handler()[method] as RouteHandler)(request, context);
}

/** Error de Neon Auth normalizado: `code` es `invalid_credentials`, `user_already_exists`, `weak_password`… */
export type AuthError = { code?: string; message?: string };

export async function signInWithEmail(email: string, password: string): Promise<AuthError | null> {
  const { error } = await getAuth().signIn.email({ email, password });
  return error ?? null;
}

export async function signUpWithEmail(email: string, password: string, name: string): Promise<AuthError | null> {
  const { error } = await getAuth().signUp.email({ email, password, name });
  return error ?? null;
}

export async function signOutSession(): Promise<void> {
  await getAuth().signOut();
}

/**
 * Usuario de la sesión actual, o `null`. Sin las variables de Auth (el build de CI) también da `null` en vez de
 * tirar, para que las páginas que lo usan puedan prerenderizarse.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET) return null;
  // La página pasa a dinámica acá, antes del SDK: si no, el SDK atrapa el aviso de Next al leer cookies durante el
  // prerender y lo registra como "Cookie validation error".
  await connection();
  const { data } = await getAuth().getSession();
  const user = data?.user;
  return user ? { id: user.id, email: user.email, name: user.name ?? null } : null;
}

export type SessionUser = { id: string; email: string; name: string | null };

/** El servidor de Auth no respondió: no es que el usuario no haya iniciado sesión. */
export class AuthUnreachable extends Error {}

/** Valor crudo de una cookie, tal como vino en el pedido (sin decodificar, para reenviarlo igual). */
function rawCookie(cookieHeader: string | null, name: string): string | null {
  for (const part of cookieHeader?.split(";") ?? []) {
    const separator = part.indexOf("=");
    if (separator > 0 && part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return null;
}

/**
 * JWT de la sesión actual para mandarle a FastAPI como `Authorization: Bearer`. `null` si no hay sesión (o venció).
 * Tira `AuthUnreachable` si Neon Auth no responde.
 */
export async function getApiToken(): Promise<string | null> {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!baseUrl) return null;
  const session = rawCookie((await headers()).get("cookie"), SESSION_COOKIE);
  // Sin cookie es lo normal de quien no ingresó (`apiFetch` pide token siempre): no se avisa.
  if (!session) return null;

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/token`, {
      headers: { Cookie: `${SESSION_COOKIE}=${session}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
  } catch (error) {
    throw new AuthUnreachable("Neon Auth no respondió", { cause: error });
  }
  if (res.status >= 500) throw new AuthUnreachable(`Neon Auth respondió ${res.status}`);
  if (!res.ok) {
    warnNoToken(`Neon Auth /token respondió ${res.status}`);
    return null;
  }
  const body = (await res.json().catch(() => null)) as { token?: unknown } | null;
  if (typeof body?.token === "string") return body.token;
  warnNoToken("Neon Auth /token no devolvió un token");
  return null;
}

/**
 * En dev, por qué una cookie de sesión no dio JWT. La página puede decir que hay sesión (lee la copia que guarda la
 * cookie firmada, hasta 5 min) mientras `/token` ya no la reconoce: sin esto, se ve igual que no haber ingresado.
 */
function warnNoToken(reason: string): void {
  if (process.env.NODE_ENV !== "production") console.warn(`[auth] sin JWT para la API: ${reason}`);
}
