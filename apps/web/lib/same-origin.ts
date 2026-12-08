/**
 * Defensa contra CSRF para los Route Handlers que cambian algo. Las Server Actions la traen de fábrica; un Route
 * Handler no.
 *
 * Pedir JSON obliga al navegador a hacer un preflight de CORS en un pedido de otro sitio (que falla), y el `Origin`,
 * si viene, tiene que ser este host.
 */
export function isSameOriginJson(request: Request): boolean {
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
