/**
 * Formato de números y distancias por idioma. Los datos se guardan siempre en metros; en inglés se muestran
 * en pies (1,5 m = 5 ft, redondeado al múltiplo de 5 más cercano) y en español y portugués, en metros con
 * coma decimal.
 */
import { DEFAULT_LOCALE, HTML_LANG, LOCALES, type Locale } from "@repo/i18n";

/** Metros → pies, en múltiplos de 5: 9 → 30, 10,5 → 35, 1,5 → 5. */
export const metersToFeet = (meters: number) => Math.round((meters * 10) / 3 / 5) * 5;

/** Número con el separador de miles del idioma: 1800 → "1,800" (en), "1.800" (pt). */
export const formatNumber = (n: number, locale: Locale = DEFAULT_LOCALE) => n.toLocaleString(HTML_LANG[locale]);

/** Solo el número de una distancia, sin unidad: "10,5" (es/pt) o "35" (en). */
export const distanceValue = (meters: number, locale: Locale = DEFAULT_LOCALE) =>
  locale === "en" ? String(metersToFeet(meters)) : String(meters).replace(".", ",");

/** Unidad de distancia del idioma. En los bloques de estadísticas el inglés usa "ft." (como la SRD). */
export const distanceUnit = (locale: Locale = DEFAULT_LOCALE, { statBlock = false } = {}) =>
  locale === "en" ? (statBlock ? "ft." : "ft") : "m";

/** "9 m" (es/pt) o "30 ft" (en); en bloques de estadísticas, "30 ft.". */
export const formatDistance = (meters: number, locale: Locale = DEFAULT_LOCALE, options: { statBlock?: boolean } = {}) =>
  `${distanceValue(meters, locale)} ${distanceUnit(locale, options)}`;

/** Idiomas en orden de preferencia: primero el pedido, después el resto en el orden de `LOCALES`. */
export const localePreference = (locale: Locale = DEFAULT_LOCALE): Locale[] =>
  [locale, ...LOCALES.filter((l) => l !== locale)];
