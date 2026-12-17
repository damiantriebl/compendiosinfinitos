/**
 * Rutas traducidas. Las carpetas de `apps/web/app/[lang]/` usan el segmento canónico (en inglés); la URL
 * pública usa el segmento traducido. El proxy traduce en los dos sentidos con estas funciones:
 *
 *   /es/personajes   ──rewrite──►   /es/characters   (carpeta app/[lang]/characters)
 *   /pt/personagens  ──rewrite──►   /pt/characters
 *   /es/characters   ─redirect─►    /es/personajes   (la URL canónica de cada idioma es la traducida)
 *   /es/civiles      ─redirect─►    /es/personajes   (segmento viejo: ver LEGACY_SEGMENTS)
 */
import { LOCALES, type Locale, type Localized } from "./locales";

/**
 * Segmento canónico → segmento en cada idioma. Incluye los slugs de los tomos (cada uno con su carpeta
 * estática) y los de sus pestañas (`/forge/armor`). Un segmento que no está acá se deja igual en todos los idiomas.
 *
 * Van sin acentos, y un segmento traducido no se repite dentro de un idioma: `TO_CANONICAL` es un mapa por idioma
 * de toda la tabla, sin importar en qué nivel de la ruta esté el segmento (lo controla `i18n.test.ts`).
 */
export const SEGMENTS = {
  characters: { es: "personajes", en: "characters", pt: "personagens" },
  "sign-in": { es: "ingresar", en: "sign-in", pt: "entrar" },
  sheet: { es: "hoja", en: "sheet", pt: "ficha" },
  primitives: { es: "primitivas", en: "primitives", pt: "primitivas" },
  abilities: { es: "atributos", en: "abilities", pt: "atributos" },
  header: { es: "cabecera", en: "header", pt: "cabecalho" },
  forge: { es: "forja", en: "forge", pt: "forja" },
  // Las pestañas de la Forja (`docs/specs/forge.md`): `/forge` es la de armas.
  armor: { es: "armaduras", en: "armor", pt: "armaduras" },
  "magic-items": { es: "objetos-magicos", en: "magic-items", pt: "itens-magicos" },
  trinkets: { es: "baratijas", en: "trinkets", pt: "bugigangas" },
  gear: { es: "objetos-no-magicos", en: "gear", pt: "itens-comuns" },
  herbarium: { es: "herbolario", en: "herbarium", pt: "herbario" },
  arcana: { es: "arcana", en: "arcana", pt: "arcana" },
  feats: { es: "dotes", en: "feats", pt: "talentos" },
  bestiary: { es: "bestiario", en: "bestiary", pt: "bestiario" },
  // Las criaturas del Bestiario después de la primera, que es la portada del tomo: `/bestiary/ashwalker`.
  ashwalker: { es: "cenizo", en: "ashwalker", pt: "cinzento" },
  library: { es: "biblioteca", en: "library", pt: "biblioteca" },
  spells: { es: "conjuros", en: "spells", pt: "magias" },
  shared: { es: "compartido", en: "shared", pt: "compartilhado" },
} as const satisfies Record<string, Localized>;
export type CanonicalSegment = keyof typeof SEGMENTS;

/**
 * Segmentos que ya no se usan → segmento canónico actual, en cualquier idioma. Mantienen vivos los links viejos:
 * el proxy los lee como la página nueva y redirige a su URL traducida.
 */
const LEGACY_SEGMENTS: Readonly<Record<string, CanonicalSegment>> = {
  // El tomo "Civiles" pasó a "Personajes": genera personajes de cualquier clase, no solo gente común.
  civiles: "characters",
  civis: "characters",
  civilians: "characters",
};

/** Parámetro de consulta que abre el generador de personajes. */
export const GENERATE_PARAM: Localized = { es: "generar", en: "generate", pt: "gerar" };

/** Al leer se acepta el nombre del parámetro en cualquier idioma. */
export const hasGenerateParam = (search: Record<string, unknown>) =>
  LOCALES.some((l) => search[GENERATE_PARAM[l]] !== undefined);

/** Parámetro de consulta que abre una tarjeta en Arcana: `?editar=spell-1000003`. */
export const EDIT_PARAM: Localized = { es: "editar", en: "edit", pt: "editar" };

/** Parámetro de consulta que muestra una tarjeta en Arcana, solo para leerla: `?ver=spell-21`. */
export const VIEW_PARAM: Localized = { es: "ver", en: "view", pt: "ver" };

/** Valor de un parámetro en cualquier idioma (el primero si se repite), o `undefined` si falta o está vacío. */
function readParam(param: Localized, search: Record<string, unknown>): string | undefined {
  for (const l of LOCALES) {
    const raw = search[param[l]];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value === "string" && value) return value;
  }
  return undefined;
}

/** Valor del parámetro de edición en cualquier idioma (el primero si se repite), o `undefined` si falta o está vacío. */
export const readEditParam = (search: Record<string, unknown>) => readParam(EDIT_PARAM, search);

/** Valor del parámetro de vista (`?ver=`), igual que `readEditParam`. */
export const readViewParam = (search: Record<string, unknown>) => readParam(VIEW_PARAM, search);

const TO_CANONICAL: Record<Locale, Map<string, string>> = Object.fromEntries(
  LOCALES.map((l) => [l, new Map(Object.entries(SEGMENTS).map(([canonical, t]) => [t[l], canonical]))]),
) as Record<Locale, Map<string, string>>;

const mapSegments = (path: string, fn: (segment: string) => string) =>
  path.split("/").map((s) => (s ? fn(decodeURIComponent(s)) : s)).join("/");

/**
 * El valor de `key` solo si es una clave propia del mapa. Un segmento de la URL puede llamarse `constructor` o
 * `__proto__`: leerlo directo de un objeto literal devolvería algo del prototipo (y el proxy redirigiría en bucle).
 */
const own = <T>(map: Readonly<Record<string, T>>, key: string): T | undefined => (Object.hasOwn(map, key) ? map[key] : undefined);

/** Ruta canónica (sin prefijo de idioma) → ruta pública traducida, sin prefijo. `/characters` → `/personajes`. */
export function localizePath(canonicalPath: string, locale: Locale): string {
  return mapSegments(canonicalPath, (s) => own<Localized>(SEGMENTS, s)?.[locale] ?? s);
}

/** Ruta pública traducida (sin prefijo) → ruta canónica. `/personagens` (pt) → `/characters`. */
export function canonicalizePath(localizedPath: string, locale: Locale): string {
  return mapSegments(localizedPath, (s) => TO_CANONICAL[locale].get(s) ?? own(LEGACY_SEGMENTS, s) ?? s);
}

/** Ruta pública completa, con prefijo: `href("es", "/characters")` → `/es/personajes`. */
export function href(locale: Locale, canonicalPath = "/"): string {
  const localized = localizePath(canonicalPath, locale);
  return localized === "/" ? `/${locale}` : `/${locale}${localized}`;
}

/** Ruta pública de la misma página en cada idioma (para el selector y para `hreflang`). */
export function alternates(canonicalPath: string): Localized {
  return Object.fromEntries(LOCALES.map((l) => [l, href(l, canonicalPath)])) as Localized;
}

/**
 * Separa una URL pública en idioma y ruta canónica. `/pt/personagens` → `{ locale: "pt", canonical: "/characters" }`.
 * Devuelve `undefined` si la ruta no empieza con un idioma.
 */
export function parsePath(pathname: string): { locale: Locale; canonical: string; localized: string } | undefined {
  const [, first, ...rest] = pathname.split("/");
  const locale = LOCALES.find((l) => l === first);
  if (!locale) return undefined;
  const localized = `/${rest.join("/")}`;
  return { locale, canonical: canonicalizePath(localized, locale), localized };
}

/**
 * Slug ASCII del nombre de una criatura: minúsculas, sin tildes ni ñ («Araña gigante» → `arana-gigante`), sin
 * apóstrofos («Will-o’-Wisp» → `will-o-wisp`) y con guiones en lugar de todo lo demás.
 */
export function creatureSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Segmento de la página de una criatura: `204-tarasca`. El id manda; el nombre es para quien lee la URL. */
export const creatureSegment = (id: number, name: string): string => `${id}-${creatureSlug(name)}`;

/**
 * Lee un segmento `<id>-<slug>` (o solo `<id>`). Devuelve `undefined` si no empieza con un id de hasta 7 dígitos,
 * como los segmentos viejos con nombre (`cenizo`), que la página resuelve aparte.
 */
export function parseCreatureSegment(segment: string): { id: number; slug: string } | undefined {
  const match = /^(\d{1,7})(?:-(.*))?$/.exec(segment);
  return match ? { id: Number(match[1]), slug: match[2] ?? "" } : undefined;
}
