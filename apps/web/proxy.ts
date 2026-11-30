/**
 * Elige el idioma y traduce las rutas (contrato en `docs/i18n.md`).
 *
 * - Sin prefijo (`/`, `/personajes`, URLs viejas): la ruta se lee como española y se redirige a la misma página
 *   en el idioma de la cookie `NEXT_LOCALE`, o el de `Accept-Language`, o español.
 * - Con prefijo: la URL pública es la traducida. La canónica sin traducir (`/es/characters`) redirige a la
 *   traducida (`/es/personajes`); la traducida se reescribe a la carpeta canónica (`/es/characters`).
 * - Toda respuesta con prefijo deja la cookie con ese idioma, así el selector se recuerda.
 */
import {
  canonicalizePath,
  href,
  isLocale,
  LOCALE_COOKIE,
  localizePath,
  negotiateLocale,
  parsePath,
  type Locale,
} from "@repo/i18n";
import { NextResponse, type NextRequest } from "next/server";

/** Un año: el idioma elegido dura hasta que se cambie en el selector. */
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function preferredLocale(request: NextRequest): Locale {
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(cookie)) return cookie;
  return negotiateLocale(request.headers.get("accept-language"));
}

function remember(response: NextResponse, locale: Locale) {
  response.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: COOKIE_MAX_AGE, sameSite: "lax" });
  return response;
}

/**
 * Misma URL (con su query) en otra ruta. Next reserializa la query al redirigir: `?generar` sale como
 * `?generar=`, que se lee igual (`hasGenerateParam` solo mira si está).
 */
function redirectUrl(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return url;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const parsed = parsePath(pathname);

  // 1. Sin prefijo: se interpreta como ruta española y se redirige al idioma preferido (con la query).
  if (!parsed) {
    return NextResponse.redirect(redirectUrl(request, href(preferredLocale(request), canonicalizePath(pathname, "es"))));
  }

  // 2. Con prefijo.
  const { locale, canonical, localized } = parsed;
  const translated = localizePath(canonical, locale);
  if (localized !== translated) {
    // Canónica (o mezcla) que no es la URL pública de este idioma: a la traducida.
    return remember(NextResponse.redirect(redirectUrl(request, href(locale, canonical))), locale);
  }
  if (localized !== canonical) {
    // Traducida: se sirve desde la carpeta canónica sin cambiar la URL.
    const url = request.nextUrl.clone();
    url.pathname = canonical === "/" ? `/${locale}` : `/${locale}${canonical}`;
    return remember(NextResponse.rewrite(url), locale);
  }
  return remember(NextResponse.next(), locale);
}

export const config = {
  // Fuera: internos de Next, la API y cualquier archivo con extensión (favicon.ico, .svg, .png…).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
