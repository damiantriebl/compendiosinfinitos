/**
 * `GET /api/shared/{token}/portrait`: el retrato de un personaje compartido, para quien tiene el link.
 *
 * Público como la página del link (`/shared/{token}`): va sin sesión. La API vuelve a revisar el token en cada pedido
 * y la respuesta no se guarda sin revalidar, así que cuando el dueño deja de compartir, la imagen deja de verse.
 */
import { proxyPortrait } from "../../../../../lib/portrait-proxy";

/** Mismo largo que acepta la API (`/compartidos/{token}`): lo demás es 404 sin preguntar. */
const TOKEN = /^[A-Za-z0-9_-]{8,32}$/;

export async function GET(request: Request, ctx: RouteContext<"/api/shared/[token]/portrait">): Promise<Response> {
  const { token } = await ctx.params;
  if (!TOKEN.test(token)) return new Response(null, { status: 404 });
  return proxyPortrait(request, `/compartidos/${token}/retrato`, { anonymous: true });
}
