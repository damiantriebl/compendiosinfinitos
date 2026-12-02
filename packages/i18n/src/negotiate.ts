/**
 * Elección del idioma a partir del encabezado `Accept-Language`. La guía de Next sugiere
 * `negotiator` + `@formatjs/intl-localematcher`; con tres idiomas sin región alcanza con esto y no suma
 * dependencias al proxy.
 */
import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from "./locales";

/** `"pt-BR,pt;q=0.9,en;q=0.8"` → `"pt"`. Respeta los pesos `q`; si no hay coincidencia, el de respaldo. */
export function negotiateLocale(acceptLanguage: string | null | undefined, fallback: Locale = DEFAULT_LOCALE): Locale {
  if (!acceptLanguage) return fallback;
  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag.toLowerCase(), q: q ? Number(q.slice(2)) : 1, index };
    })
    .filter((x) => x.tag && Number.isFinite(x.q) && x.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const { tag } of ranked) {
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }
  return fallback;
}

export { LOCALES };
