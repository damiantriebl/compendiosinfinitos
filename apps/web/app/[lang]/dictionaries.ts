/**
 * Diccionarios de la web (guía de i18n de Next 16). Se cargan solo en el servidor; el idioma sale de
 * `lang()` de `next/root-params`, así nadie tiene que pasarlo por props. Los Client Components reciben su
 * parte del diccionario como prop.
 *
 * El tipo sale de `es.json`: si a `en.json` o `pt.json` les falta una clave, falla la compilación.
 */
import { DEFAULT_LOCALE, HTML_LANG, LOCALES, alternates, href, isLocale, localizePath, type Locale } from "@repo/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";

export type Dictionary = typeof import("./dictionaries/es.json");

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  es: () => import("./dictionaries/es.json").then((m) => m.default),
  en: () => import("./dictionaries/en.json").then((m) => m.default),
  pt: () => import("./dictionaries/pt.json").then((m) => m.default),
};

export const hasLocale = isLocale;

/** Idioma de la ruta actual. Un prefijo que no es idioma da 404. */
export async function getLocale(): Promise<Locale> {
  const locale = await lang();
  if (!hasLocale(locale)) notFound();
  return locale;
}

export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()]();
}

/**
 * Metadata de una página: título y descripción ya traducidos, la URL canónica en este idioma y las
 * alternativas en los otros (`hreflang`). `x-default` apunta a la ruta sin prefijo, que el proxy redirige
 * al idioma de cada visitante.
 */
export async function pageMetadata(canonical: string, meta: { title?: string; description?: string }): Promise<Metadata> {
  const locale = await getLocale();
  const urls = alternates(canonical);
  const languages: Record<string, string> = Object.fromEntries(LOCALES.map((l) => [HTML_LANG[l], urls[l]]));
  languages["x-default"] = localizePath(canonical, DEFAULT_LOCALE);
  return {
    ...(meta.title ? { title: meta.title } : {}),
    ...(meta.description ? { description: meta.description } : {}),
    alternates: { canonical: href(locale, canonical), languages },
  };
}
