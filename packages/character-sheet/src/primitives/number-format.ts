/**
 * Formatos numéricos de la hoja: qué se puede escribir en cada campo, cómo se lee, cómo se muestra y cuánto
 * sube o baja con las flechas. Sin React: lo usa `NumberField` y se prueba solo.
 */
import type { Locale } from "@repo/i18n";

export type NumberFormat =
  /** Entero sin signo: nivel, CA, PG, puntuaciones, monedas… */
  | { kind: "int"; min: number; max: number }
  /** Entero con signo siempre visible («+3», «-1»): modificadores, salvaciones, habilidades, iniciativa. */
  | { kind: "signed"; min: number; max: number }
  /** Distancia con unidad: «9 m» (es/pt, de a 1,5) o «30 ft» (en, de a 5). */
  | { kind: "distance" }
  /** Nivel de conjuro 0–9; el 0 se muestra con la marca de truco del idioma («T», «C»). */
  | { kind: "cantrip" };

/** Marca de truco en la columna de nivel de conjuros (la misma que usa `@repo/rules`). */
export const CANTRIP_MARK: Record<Locale, string> = { es: "T", en: "C", pt: "T" };

const UNIT: Record<Locale, string> = { es: "m", en: "ft", pt: "m" };
/** Máximo de una distancia en la unidad del idioma (300 m ≈ 1000 ft). */
const MAX_DISTANCE: Record<Locale, number> = { es: 300, en: 1000, pt: 300 };

const MINUS = /[−–]/g;

export function bounds(format: NumberFormat, locale: Locale): { min: number; max: number } {
  switch (format.kind) {
    case "int":
    case "signed":
      return { min: format.min, max: format.max };
    case "distance":
      return { min: 0, max: MAX_DISTANCE[locale] };
    case "cantrip":
      return { min: 0, max: 9 };
  }
}

/** Paso de las flechas (sin Shift). */
export const stepOf = (format: NumberFormat, locale: Locale): number =>
  format.kind === "distance" ? (locale === "en" ? 5 : 1.5) : 1;

export const clamp = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, n));

/**
 * ¿Se puede estar escribiendo esto? Se aceptan estados intermedios («», «+», «10,», «9 »); lo demás se rechaza
 * sin cambiar el valor (no entran letras en un número).
 */
export function isPartial(format: NumberFormat, text: string, locale: Locale): boolean {
  const { max } = bounds(format, locale);
  const digits = String(Math.trunc(max)).length;
  switch (format.kind) {
    case "int":
      return new RegExp(`^\\d{0,${digits}}$`).test(text);
    case "signed":
      return new RegExp(`^[+\\-−–]?\\d{0,${digits}}$`).test(text);
    case "distance": {
      // El número y, opcional, la unidad del idioma a medio escribir («9 m», «30 f», «30 ft»).
      const unit = UNIT[locale];
      const partialUnit = [...unit].map((_, i) => unit.slice(0, i + 1)).join("|");
      return new RegExp(`^\\d{0,${digits}}(?:[.,]\\d?)?\\s*(?:${partialUnit})?$`, "i").test(text);
    }
    case "cantrip":
      return /^\d?$/.test(text) || text.toUpperCase() === CANTRIP_MARK[locale];
  }
}

/** Número que representa el texto, o `undefined` si está vacío o a medio escribir («+», «-»). */
export function parse(format: NumberFormat, text: string, locale: Locale): number | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (format.kind === "cantrip" && t.toUpperCase() === CANTRIP_MARK[locale]) return 0;
  const match = /^[+\-]?\d+(?:[.,]\d+)?/.exec(t.replace(MINUS, "-"));
  if (!match) return undefined;
  const n = Number(match[0].replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

/** Texto canónico de un número en el formato: «+3», «9 m», «10,5 m», «30 ft», «T». */
export function format(fmt: NumberFormat, n: number, locale: Locale): string {
  switch (fmt.kind) {
    case "int":
      return String(Math.round(n));
    case "signed": {
      const r = Math.round(n);
      return r >= 0 ? `+${r}` : String(r);
    }
    case "distance": {
      const value = locale === "en" ? String(Math.round(n)) : String(Math.round(n * 10) / 10).replace(".", ",");
      return `${value} ${UNIT[locale]}`;
    }
    case "cantrip":
      return n === 0 ? CANTRIP_MARK[locale] : String(Math.round(n));
  }
}

/** Texto al salir del campo: acotado al rango y en su forma canónica. Vacío o a medio escribir queda vacío. */
export function normalize(fmt: NumberFormat, text: string, locale: Locale): string {
  const n = parse(fmt, text, locale);
  return n === undefined ? "" : format(fmt, clamp(n, bounds(fmt, locale)), locale);
}

/**
 * Texto después de subir (`direction` 1) o bajar (-1) `multiplier` pasos. Vacío arranca en 0 acotado al rango
 * (Nivel vacío ↑ → 1). Una distancia se alinea a la grilla del paso (10 m ↑ → 10,5 m).
 */
export function stepped(fmt: NumberFormat, text: string, direction: 1 | -1, multiplier: number, locale: Locale): string {
  const range = bounds(fmt, locale);
  const current = parse(fmt, text, locale);
  if (current === undefined) return format(fmt, clamp(0, range), locale);
  const step = stepOf(fmt, locale) * multiplier;
  const raw = current + direction * step;
  // En la grilla del paso: desde 10 (fuera de la grilla de 1,5) ↑ da 10,5 y ↓ da 9.
  const unit = stepOf(fmt, locale);
  const snapped = fmt.kind === "distance" && Math.abs(current / unit - Math.round(current / unit)) > 1e-9
    ? (direction > 0 ? Math.ceil(current / unit) : Math.floor(current / unit)) * unit
    : raw;
  return format(fmt, clamp(snapped, range), locale);
}
