/**
 * Idiomas del compendio. Es la única lista: la usan la web (rutas, diccionarios), la hoja de personaje
 * (labels) y las reglas (texto que escriben en la hoja y en los bloques de monstruo).
 */
export const LOCALES = ["es", "en", "pt"] as const;
export type Locale = (typeof LOCALES)[number];

/** Idioma de respaldo: si el navegador no pide ninguno de los tres, y si falta una traducción. */
export const DEFAULT_LOCALE: Locale = "es";

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (LOCALES as readonly string[]).includes(value);

/** Para el atributo `lang` de `<html>` y para `hreflang`. El portugués usa la terminología de Brasil. */
export const HTML_LANG: Record<Locale, string> = { es: "es", en: "en", pt: "pt-BR" };

/** Cada idioma escrito en sí mismo, para el selector. */
export const LOCALE_NAMES: Record<Locale, string> = { es: "Español", en: "English", pt: "Português" };

/** Cookie donde se recuerda el idioma elegido en el selector. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Un texto en los tres idiomas. */
export type Localized<T = string> = Record<Locale, T>;

/** Un texto en algunos idiomas: lo que falta se toma del idioma por defecto. */
export type PartiallyLocalized<T = string> = { [DEFAULT_LOCALE]: T } & Partial<Record<Locale, T>>;

/** Texto en el idioma pedido, con respaldo en el idioma por defecto. */
export function translate<T>(text: PartiallyLocalized<T> | Localized<T>, locale: Locale): T {
  return (text as Partial<Record<Locale, T>>)[locale] ?? (text as Record<Locale, T>)[DEFAULT_LOCALE];
}
