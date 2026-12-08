/**
 * `GET /api/characters/{id}/portrait/status`: cómo va el retrato y cuánto cupo queda (`PortraitState`).
 *
 * La ficha lo consulta mientras el retrato se dibuja. Cada consulta hace avanzar la generación en la API, así que
 * también es lo que la termina si el pedido original se cortó (se cerró la pestaña, se recargó la página).
 */
import { ApiUnreachable, apiFetch } from "../../../../../../lib/api";
import { UUID } from "../../../../../../lib/portrait-proxy";

export async function GET(request: Request, ctx: RouteContext<"/api/characters/[id]/portrait/status">): Promise<Response> {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response(null, { status: 404 });

  let res: Response;
  try {
    res = await apiFetch(`/personajes/${id}/retrato/estado`, { signal: request.signal });
  } catch (error) {
    if (error instanceof ApiUnreachable) return new Response(null, { status: 503 });
    throw error;
  }
  if (!res.ok) return new Response(null, { status: res.status === 401 ? 401 : res.status >= 500 ? 502 : 404 });
  // El estado cambia de un pedido al otro: nada lo guarda.
  return Response.json(await res.json(), { headers: { "Cache-Control": "no-store" } });
}
