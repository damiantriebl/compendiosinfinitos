/**
 * `POST /api/characters/generate`: genera un personaje y devuelve el stream de FastAPI (`text/event-stream`) tal cual,
 * para que la hoja se llene mientras el modelo escribe. Los eventos están en `GenerationWireEvent` (`contract.ts`).
 *
 * Es un Route Handler y no una Server Action porque una acción devuelve un solo valor al final. La URL de la API y el
 * JWT se quedan en el servidor, como en `lib/api.ts`.
 *
 * Antes de empezar el stream, los errores (sin sesión, sin cupo, API caída) vuelven como JSON `{ error }` con el
 * mensaje ya traducido y el status de la API. Después, como evento `error`.
 *
 * Con `GENERATOR=mock` usa el generador falso (`mock-stream.ts`): lo usan los tests de Playwright para no gastar cupo.
 */
import { isLocale, translate, type Locale } from "@repo/i18n";
import { API_DOWN, GENERATION_FAILED, SIGN_IN_REQUIRED, apiErrorMessage } from "../../../[lang]/characters/api-errors";
import { normalizeRequest } from "../../../[lang]/characters/contract";
import { mockGenerationStream } from "../../../[lang]/characters/mock-stream";
import { ApiUnreachable, apiFetch } from "../../../../lib/api";
import { AuthUnreachable, getApiToken } from "../../../../lib/auth/server";

/** Más que el corte de la API (80 s): si el modelo tarda, corta FastAPI, avisa y devuelve la planilla. */
const GENERATION_TIMEOUT_MS = 90_000;

/** `no-transform` para que nada lo comprima en el camino: comprimir junta los pedazos y se pierde el streaming. */
const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

const failure = (message: string, status: number) => Response.json({ error: message }, { status });

/**
 * Las Server Actions traen de fábrica la defensa contra CSRF; un Route Handler no. Pedir JSON obliga al navegador a
 * hacer un preflight de CORS en un pedido de otro sitio (que falla), y el `Origin`, si viene, tiene que ser este host.
 */
function isSameOriginJson(request: Request): boolean {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginJson(request)) return new Response(null, { status: 403 });
  const body = (await request.json().catch(() => null)) as { data?: unknown; locale?: unknown } | null;
  const lang: Locale = isLocale(body?.locale) ? body.locale : "es";
  const data = body?.data && typeof body.data === "object" ? (body.data as Record<string, unknown>) : {};

  // Generar gasta tokens del modelo y la API lleva un cupo diario por usuario: sin sesión no se llega a la API.
  try {
    if (!(await getApiToken())) return failure(translate(SIGN_IN_REQUIRED, lang), 401);
  } catch (error) {
    if (error instanceof AuthUnreachable) return failure(translate(API_DOWN, lang), 503);
    throw error;
  }
  const characterRequest = normalizeRequest(data, lang);

  if (process.env.GENERATOR === "mock") return new Response(mockGenerationStream(characterRequest), { headers: SSE_HEADERS });

  let res: Response;
  try {
    res = await apiFetch(
      "/personajes/generar",
      // La señal del navegador: si cierra la pestaña, se corta el pedido y la API deja de llamar al modelo.
      { method: "POST", body: JSON.stringify(characterRequest), headers: { Accept: "text/event-stream" }, signal: request.signal },
      { timeoutMs: GENERATION_TIMEOUT_MS },
    );
  } catch (error) {
    if (error instanceof ApiUnreachable) return failure(translate(API_DOWN, lang), 503);
    throw error;
  }
  if (!res.ok || !res.body) {
    if (process.env.NODE_ENV !== "production") console.warn("[characters] generation failed:", res.status);
    return failure(await apiErrorMessage(res, GENERATION_FAILED, lang), res.ok ? 502 : res.status);
  }
  return new Response(res.body, { headers: SSE_HEADERS });
}
