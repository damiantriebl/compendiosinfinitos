"use client";

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n";
import type { ReactNode } from "react";
import type { Field } from "../../types";
import { SheetDefs } from "../../primitives";
import { AbilitiesDecoration, renderAbilities } from "./abilities";
import { HeaderDecoration, renderHeader } from "./header";
import { RightColumnDecoration, renderRightColumn } from "./right-column";
import { TrainingDecoration, renderTraining } from "./training";

/** Decoración SVG completa de la página 1. */
export function Page1Decoration() {
  return (
    <>
      <SheetDefs />
      <HeaderDecoration />
      <AbilitiesDecoration />
      <RightColumnDecoration />
      <TrainingDecoration />
    </>
  );
}

/** Control de cada campo de la página 1; `undefined` deja el control genérico. */
export function renderPage1(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  return (
    renderHeader(field, locale) ??
    renderAbilities(field, locale) ??
    renderRightColumn(field, locale) ??
    renderTraining(field, locale)
  );
}
