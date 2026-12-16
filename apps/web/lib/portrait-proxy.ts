/**
 * Las imágenes de los retratos salen de FastAPI, que el navegador no puede llamar (la URL de la API y el JWT se quedan
 * en el servidor). Esto las pasa tal cual, con sus cabeceras de caché. Solo servidor.
 */
import { ApiUnreachable, apiFetch, type ApiFetchOptions } from "./api";

/** Un uuid: cualquier otra cosa es 404 sin preguntarle a la API. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que decide la API sobre la imagen y tiene que llegar al navegador. */
const PASS_HEADERS = ["content-type", "cache-control", "etag", "x-content-type-options"];

function passHeaders(res: Response): Headers {
  const headers = new Headers();
  for (const name of PASS_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

/**
 * La imagen que responde la API en `path`. Reenvía `If-None-Match`: si el navegador ya la tiene, vuelve un 304 sin
 * cuerpo. Sin imagen (o sin permiso para verla) responde 404, sin dar más detalle.
 */
export async function proxyPortrait(request: Request, path: string, options?: ApiFetchOptions): Promise<Response> {
  const headers = new Headers();
  const etag = request.headers.get("if-none-match");
  if (etag) headers.set("If-None-Match", etag);

  let res: Response;
  try {
    res = await apiFetch(path, { headers, signal: request.signal }, options);
  } catch (error) {
    if (error instanceof ApiUnreachable) return new Response(null, { status: 503 });
    throw error;
  }
  if (res.status === 304) return new Response(null, { status: 304, headers: passHeaders(res) });
  if (res.status === 401) return new Response(null, { status: 401 });
  if (!res.ok || !res.body) return new Response(null, { status: res.status >= 500 ? 502 : 404 });
  return new Response(res.body, { headers: passHeaders(res) });
}
