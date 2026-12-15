/**
 * El retrato de un personaje, para su dueño.
 *
 * - `GET`: la imagen. La URL lleva la versión (`?v=`), así que el navegador la guarda para siempre.
 * - `POST`: pide el retrato. Gasta uno del cupo mensual y responde el estado y el cupo (`PortraitState`); si falla,
 *   `{ error }` con el mensaje ya traducido y el status de la API.
 *
 * Son Route Handlers y no Server Actions: Next corre las acciones de a una, y pedir un retrato tarda varios segundos
 * (mientras tanto no se podría guardar la ficha). La URL de la API y el JWT se quedan en el servidor, como en
 * `lib/api.ts`.
 */
import { isLocale, translate, type Locale } from "@repo/i18n";
import { API_DOWN, PORTRAIT_FAILED, apiErrorMessage } from "../../../../[lang]/characters/api-errors";
import { ApiUnreachable, apiFetch } from "../../../../../lib/api";
import { UUID, proxyPortrait } from "../../../../../lib/portrait-proxy";
import { isSameOriginJson } from "../../../../../lib/same-origin";

/**
 * La API dibuja el retrato antes de responder (el proveedor, Gemini por defecto, tarda unos segundos, más con cola).
 * Si se pasa de esto, el cliente sigue preguntando el estado: la generación no se corta porque este pedido se canse
 * de esperar.
 */
const START_TIMEOUT_MS = 120_000;

const failure = (message: string, status: number) => Response.json({ error: message }, { status });

export async function GET(request: Request, ctx: RouteContext<"/api/characters/[id]/portrait">): Promise<Response> {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response(null, { status: 404 });
  return proxyPortrait(request, `/personajes/${id}/retrato`);
}

export async function POST(request: Request, ctx: RouteContext<"/api/characters/[id]/portrait">): Promise<Response> {
  if (!isSameOriginJson(request)) return new Response(null, { status: 403 });
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response(null, { status: 404 });
  const body = (await request.json().catch(() => null)) as { locale?: unknown } | null;
  const lang: Locale = isLocale(body?.locale) ? body.locale : "es";

  let res: Response;
  try {
    // Sin la señal del navegador: si cierra la pestaña, la generación sigue y la encuentra al volver.
    res = await apiFetch(`/personajes/${id}/retrato`, { method: "POST" }, { timeoutMs: START_TIMEOUT_MS });
  } catch (error) {
    if (error instanceof ApiUnreachable) return failure(translate(API_DOWN, lang), 503);
    throw error;
  }
  if (!res.ok) {
    if (process.env.NODE_ENV !== "production") console.warn("[portraits] start failed:", res.status);
    return failure(await apiErrorMessage(res, PORTRAIT_FAILED, lang), res.status);
  }
  return Response.json(await res.json());
}
