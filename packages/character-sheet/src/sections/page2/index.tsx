"use client";

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n";
import type { ReactNode } from "react";
import type { Field } from "../../types";
import { SheetDefs } from "../../primitives";
import { RightColumn2Decoration, renderRightColumn2 } from "./right-column";
import { SpellsDecoration, renderSpells } from "./spells";

/** Decoración SVG completa de la página 2. */
export function Page2Decoration() {
  return (
    <>
      <SheetDefs />
      <SpellsDecoration />
      <RightColumn2Decoration />
    </>
  );
}

/** Control de cada campo de la página 2; `undefined` deja el control genérico. */
export function renderPage2(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  return renderSpells(field, locale) ?? renderRightColumn2(field, locale);
}
