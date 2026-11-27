"use client";

import type { Locale } from "@repo/i18n";
import type { CSSProperties } from "react";
import { CharacterSheet } from "../page/CharacterSheet";
import type { Field, SheetValues } from "../types";
import { Page1Decoration, renderPage1 } from "./page1";
import { Page2Decoration, renderPage2 } from "./page2";

const renderSheet = (field: Field, locale: Locale) =>
  field.page === 1 ? renderPage1(field, locale) : renderPage2(field, locale);

/**
 * La hoja D&D 2024 con el diseño propio de todas las secciones. Se puede usar desde un server component.
 * `locale` (por defecto `es`) traduce labels, nombres accesibles y la decoración.
 */
export function Dnd2024Sheet({
  initial,
  locale,
  style,
}: {
  initial?: SheetValues;
  locale?: Locale;
  style?: CSSProperties;
}) {
  return (
    <CharacterSheet
      initial={initial}
      locale={locale}
      style={style}
      decoration={{ 1: <Page1Decoration />, 2: <Page2Decoration /> }}
      render={renderSheet}
    />
  );
}
