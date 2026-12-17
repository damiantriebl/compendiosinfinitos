/**
 * Formato de números y distancias por idioma. Los datos se guardan siempre en metros; se muestran en la unidad
 * pedida, y si no se pide, en la del idioma: pies en inglés (1,5 m = 5 ft, redondeado al múltiplo de 5 más
 * cercano) y metros con coma decimal en español y portugués.
 */
import { DEFAULT_LOCALE, HTML_LANG, LOCALES, type Locale } from "@repo/i18n";

/** Unidad en que se muestran las distancias. */
export type DistanceUnit = "m" | "ft";

/** Unidad de cada idioma cuando no se elige otra: pies en inglés, metros en español y portugués. */
export const defaultUnit = (locale: Locale): DistanceUnit => (locale === "en" ? "ft" : "m");

/** Metros → pies, en múltiplos de 5: 9 → 30, 10,5 → 35, 1,5 → 5. */
export const metersToFeet = (meters: number) => Math.round((meters * 10) / 3 / 5) * 5;

/** Número con el separador de miles del idioma: 1800 → "1,800" (en), "1.800" (pt). */
export const formatNumber = (n: number, locale: Locale = DEFAULT_LOCALE) => n.toLocaleString(HTML_LANG[locale]);

/** Un número de metros escrito en el idioma: "10.5" (en) o "10,5" (es/pt). */
const meterValue = (meters: number, locale: Locale) =>
  locale === "en" ? String(meters) : String(meters).replace(".", ",");

/** Solo el número de una distancia, sin unidad: "10,5" (es/pt en metros) o "35" (en pies). */
export const distanceValue = (meters: number, locale: Locale = DEFAULT_LOCALE, unit: DistanceUnit = defaultUnit(locale)) =>
  unit === "ft" ? String(metersToFeet(meters)) : meterValue(meters, locale);

/** Pies en cada idioma, por si se eligen fuera del inglés. */
const FEET: Record<Locale, string> = { es: "pies", en: "ft", pt: "pés" };

/** Unidad de distancia. En los bloques de estadísticas el inglés usa "ft." (como la SRD). */
export const distanceUnit = (
  locale: Locale = DEFAULT_LOCALE,
  { statBlock = false, unit = defaultUnit(locale) }: { statBlock?: boolean; unit?: DistanceUnit } = {},
) => (unit === "m" ? "m" : locale === "en" && statBlock ? "ft." : FEET[locale]);

/** "9 m" (es/pt) o "30 ft" (en); en bloques de estadísticas, "30 ft."; con `unit`, en la unidad elegida. */
export const formatDistance = (
  meters: number,
  locale: Locale = DEFAULT_LOCALE,
  options: { statBlock?: boolean; unit?: DistanceUnit } = {},
) => `${distanceValue(meters, locale, options.unit)} ${distanceUnit(locale, options)}`;

/**
 * Marcador de distancia en la prosa: metros (o un par "6/18") y, en inglés, la forma del texto original.
 * `⟦9|feet⟧` → "30 feet" / "9 meters"; `⟦36|ft⟧` → "120 ft" / "36 m"; `⟦18|foot⟧` → "60-foot" / "18-meter";
 * `⟦1500|mile⟧` → "1 mile" / "1.5 km". Sin forma, "60 pies" / "18 m". Un "+" después del número es "o más":
 * `⟦6+|feet⟧` → "20+ feet".
 */
const MARKER = /⟦(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)(\+)?(?:\|(feet|ft|foot|mile))?⟧/g;

/** Palabras de cada forma, en singular y plural; las abreviaturas no cambian. */
const WORDS = {
  feet: { en: ["foot", "feet"], es: ["pie", "pies"], pt: ["pé", "pés"] },
  meters: { en: ["meter", "meters"], es: ["m", "m"], pt: ["m", "m"] },
  miles: { en: ["mile", "miles"], es: ["milla", "millas"], pt: ["milha", "milhas"] },
} as const;

/**
 * Reemplaza los marcadores de distancia de un texto por la distancia en `unit` (por defecto, la del idioma).
 * Los metros del marcador vuelven a pies exactos (0,6 m → 2 ft), no al múltiplo de 5 de `metersToFeet`.
 * Un texto sin marcadores, o con uno mal formado, vuelve igual.
 */
export function renderDistances(text: string, locale: Locale = DEFAULT_LOCALE, unit: DistanceUnit = defaultUnit(locale)) {
  if (!text.includes("⟦")) return text;
  return text.replace(MARKER, (_, value: string, more?: "+", form?: "feet" | "ft" | "foot" | "mile") => {
    const meters = value.split("/").map(Number);
    const plural = meters.length > 1 || !!more || meters[0] !== (form === "mile" ? 1500 : unit === "ft" ? 0.3 : 1);
    const word = (w: keyof typeof WORDS) => WORDS[w][locale][plural ? 1 : 0];
    if (form === "mile") {
      return unit === "ft"
        ? `${meters.map((m) => meterValue(m / 1500, locale)).join("/")}${more ?? ""} ${word("miles")}`
        : `${meters.map((m) => meterValue(m / 1000, locale)).join("/")}${more ?? ""} km`;
    }
    const numbers = (unit === "ft"
      ? meters.map((m) => String(Math.round((m * 10) / 3))).join("/")
      : meters.map((m) => meterValue(m, locale)).join("/")) + (more ?? "");
    // Las formas del inglés reproducen el texto de la SRD; en español y portugués no hay formas.
    if (locale === "en" && form === "foot") return `${numbers}-${unit === "ft" ? "foot" : "meter"}`;
    if (locale === "en" && form === "feet") return `${numbers} ${word(unit === "ft" ? "feet" : "meters")}`;
    return `${numbers} ${unit === "ft" ? (locale === "en" ? "ft" : word("feet")) : "m"}`;
  });
}

/** Idiomas en orden de preferencia: primero el pedido, después el resto en el orden de `LOCALES`. */
export const localePreference = (locale: Locale = DEFAULT_LOCALE): Locale[] =>
  [locale, ...LOCALES.filter((l) => l !== locale)];
