/**
 * Opciones para los campos de la hoja (`@repo/character-sheet`), armadas desde las tablas. La hoja no conoce las
 * reglas: quien la monta le pasa esto como `options`.
 */
import type { Locale } from "@repo/i18n";
import {
  ABILITIES, ABILITY_INFO, ALIGNMENTS, BACKGROUNDS, CLASSES, SIZES, SPECIES, SUBCLASSES, classNames,
} from "./tables";

/** Opción con un valor (lo que se escribe en la hoja) distinto de lo que se lee en la lista. */
export interface SheetOption { value: string; label: string }

/**
 * Prefijo de las listas de subclases de una clase: `subclass@Guerrero` (con el nombre de la clase en el idioma
 * de la hoja). `subclass` a secas tiene todas.
 */
export const SUBCLASS_OPTIONS_PREFIX = "subclass@";

const byName = (locale: Locale) => (a: string, b: string) => a.localeCompare(b, locale);

/**
 * Listas por clave de la hoja:
 * - Con texto libre (se puede escribir otra cosa, homebrew): `class`, `subclass`, `subclass@<clase>`, `species`,
 *   `background`.
 * - Cerradas (solo se elige): `size` y `spellcasting_ability` (abreviatura en la hoja, nombre en la lista) y
 *   `alignment`.
 */
export function sheetOptions(locale: Locale): Record<string, readonly (string | SheetOption)[]> {
  const subclasses = Object.values(SUBCLASSES);
  const options: Record<string, readonly (string | SheetOption)[]> = {
    class: classNames(locale),
    subclass: subclasses.map((s) => s.name[locale]).sort(byName(locale)),
    species: Object.values(SPECIES).map((s) => s.name[locale]).sort(byName(locale)),
    background: Object.values(BACKGROUNDS).map((b) => b.name[locale]).sort(byName(locale)),
    size: Object.values(SIZES).map((s) => ({ value: s.abbr[locale], label: s.name[locale] })),
    spellcasting_ability: ABILITIES.map((a) => ({ value: ABILITY_INFO[a].abbr[locale], label: ABILITY_INFO[a].name[locale] })),
    alignment: Object.values(ALIGNMENTS).map((a) => a.name[locale]),
  };
  for (const s of subclasses) {
    const key = SUBCLASS_OPTIONS_PREFIX + CLASSES[s.classId].name[locale];
    options[key] = [...(options[key] ?? []), s.name[locale]];
  }
  return options;
}
