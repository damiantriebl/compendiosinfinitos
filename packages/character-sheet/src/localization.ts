/**
 * Textos de la hoja por idioma. Funciones puras (sirven en server components); los componentes de la hoja
 * obtienen el idioma con `useSheetLocale()` (ver `state.tsx`).
 *
 * - Labels de campos, nombres accesibles y títulos de sección: generados desde el mapa (español) y
 *   `source/i18n/<idioma>.json` (ver `scripts/gen.mjs`).
 * - Textos de la decoración SVG: cada sección los declara como `Localized` junto a su geometría y los
 *   resuelve con `translate(texto, locale)` de `@repo/i18n`.
 */
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n";
import {
  ACCESSIBLE_NAMES,
  FIELD_LABELS,
  SECTION_TEXTS,
  SECTIONS,
  type FieldKey,
  type SectionText,
} from "./generated/fields.gen";
import type { Field } from "./types";

export type { Locale, Localized } from "@repo/i18n";

const keyOf = (field: Field | string): string => (typeof field === "string" ? field : field.key);

/**
 * Nombre accesible único del campo en el idioma pedido (en tablas: "Weapons, row 3, Damage & Type").
 * Acepta el campo o su clave. Un campo que no está en el mapa usa su `label` (o la clave).
 */
export function accessibleName(field: Field | string, locale: Locale = DEFAULT_LOCALE): string {
  return (
    ACCESSIBLE_NAMES[locale][keyOf(field) as FieldKey] ?? (typeof field === "string" ? field : field.label)
  );
}

/** Label del campo en el idioma pedido. Un campo que no está en el mapa usa su `label` (o la clave). */
export function fieldLabel(field: Field | string, locale: Locale = DEFAULT_LOCALE): string {
  return FIELD_LABELS[locale][keyOf(field) as FieldKey] ?? (typeof field === "string" ? field : field.label);
}

/** Título (y columnas, en tablas) de una sección del mapa en el idioma pedido. */
export function sectionText(section: string, locale: Locale = DEFAULT_LOCALE): SectionText {
  return SECTION_TEXTS[locale][section] ?? { title: SECTIONS[section]?.title ?? section };
}
