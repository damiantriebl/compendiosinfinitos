/**
 * El busto del retrato: la cabeza recortada de la lámina, para la tarjeta del personaje en la biblioteca. La recorta
 * la API (`GET /personajes/{id}/retrato/busto`); esto la pasa con sus cabeceras de caché, como la lámina entera.
 */
import { UUID, proxyPortrait } from "../../../../../../lib/portrait-proxy";

export async function GET(request: Request, ctx: RouteContext<"/api/characters/[id]/portrait/bust">): Promise<Response> {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response(null, { status: 404 });
  return proxyPortrait(request, `/personajes/${id}/retrato/busto`);
}
