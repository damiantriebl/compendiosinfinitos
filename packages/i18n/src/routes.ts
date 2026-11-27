/**
 * Rutas traducidas. Las carpetas de `apps/web/app/[lang]/` usan el segmento canónico (en inglés); la URL
 * pública usa el segmento traducido. El proxy traduce en los dos sentidos con estas funciones:
 *
 *   /es/civiles  ──rewrite──►  /es/civilians   (carpeta app/[lang]/civilians)
 *   /pt/civis    ──rewrite──►  /pt/civilians
 *   /es/civilians ─redirect─►  /es/civiles     (la URL canónica de cada idioma es la traducida)
 */
import { LOCALES, type Locale, type Localized } from "./locales";

/**
 * Segmento canónico → segmento en cada idioma. Incluye los slugs de los tomos (valores del parámetro
 * `[tome]`). Un segmento que no está acá se deja igual en todos los idiomas.
 */
export const SEGMENTS = {
  civilians: { es: "civiles", en: "civilians", pt: "civis" },
  "sign-in": { es: "ingresar", en: "sign-in", pt: "entrar" },
  sheet: { es: "hoja", en: "sheet", pt: "ficha" },
  primitives: { es: "primitivas", en: "primitives", pt: "primitivas" },
  abilities: { es: "atributos", en: "abilities", pt: "atributos" },
  header: { es: "cabecera", en: "header", pt: "cabecalho" },
  forge: { es: "forja", en: "forge", pt: "forja" },
  herbarium: { es: "herbolario", en: "herbarium", pt: "herbario" },
  arcana: { es: "arcana", en: "arcana", pt: "arcana" },
  bestiary: { es: "bestiario", en: "bestiary", pt: "bestiario" },
} as const satisfies Record<string, Localized>;
export type CanonicalSegment = keyof typeof SEGMENTS;

/** Parámetro de consulta que abre el generador de civiles. */
export const GENERATE_PARAM: Localized = { es: "generar", en: "generate", pt: "gerar" };

/** Al leer se acepta el nombre del parámetro en cualquier idioma. */
export const hasGenerateParam = (search: Record<string, unknown>) =>
  LOCALES.some((l) => search[GENERATE_PARAM[l]] !== undefined);

const TO_CANONICAL: Record<Locale, Map<string, string>> = Object.fromEntries(
  LOCALES.map((l) => [l, new Map(Object.entries(SEGMENTS).map(([canonical, t]) => [t[l], canonical]))]),
) as Record<Locale, Map<string, string>>;

const mapSegments = (path: string, fn: (segment: string) => string) =>
  path.split("/").map((s) => (s ? fn(decodeURIComponent(s)) : s)).join("/");

/** Ruta canónica (sin prefijo de idioma) → ruta pública traducida, sin prefijo. `/civilians` → `/civiles`. */
export function localizePath(canonicalPath: string, locale: Locale): string {
  return mapSegments(canonicalPath, (s) => (SEGMENTS as Record<string, Localized>)[s]?.[locale] ?? s);
}

/** Ruta pública traducida (sin prefijo) → ruta canónica. `/civis` (pt) → `/civilians`. */
export function canonicalizePath(localizedPath: string, locale: Locale): string {
  return mapSegments(localizedPath, (s) => TO_CANONICAL[locale].get(s) ?? s);
}

/** Ruta pública completa, con prefijo: `href("es", "/civilians")` → `/es/civiles`. */
export function href(locale: Locale, canonicalPath = "/"): string {
  const localized = localizePath(canonicalPath, locale);
  return localized === "/" ? `/${locale}` : `/${locale}${localized}`;
}

/** Ruta pública de la misma página en cada idioma (para el selector y para `hreflang`). */
export function alternates(canonicalPath: string): Localized {
  return Object.fromEntries(LOCALES.map((l) => [l, href(l, canonicalPath)])) as Localized;
}

/**
 * Separa una URL pública en idioma y ruta canónica. `/pt/civis` → `{ locale: "pt", canonical: "/civilians" }`.
 * Devuelve `undefined` si la ruta no empieza con un idioma.
 */
export function parsePath(pathname: string): { locale: Locale; canonical: string; localized: string } | undefined {
  const [, first, ...rest] = pathname.split("/");
  const locale = LOCALES.find((l) => l === first);
  if (!locale) return undefined;
  const localized = `/${rest.join("/")}`;
  return { locale, canonical: canonicalizePath(localized, locale), localized };
}
