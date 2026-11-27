"use client";

import type { Locale } from "@repo/i18n";
import type { CSSProperties, ReactNode } from "react";
import { SheetProvider } from "../state";
import type { SheetValues } from "../types";
import { ControlLayer, type RenderField } from "./ControlLayer";
import { Page } from "./Page";

/** La hoja completa: estado + las dos páginas, una debajo de la otra. */
export function CharacterSheet({
  initial,
  locale,
  decoration,
  render,
  style,
}: {
  initial?: SheetValues;
  /** Idioma de labels, nombres accesibles y decoración. Por defecto `es`. */
  locale?: Locale;
  /** Decoración SVG por página (la agregan las secciones). Lee el idioma con `useSheetLocale()`. */
  decoration?: { 1?: ReactNode; 2?: ReactNode };
  render?: RenderField;
  /** Estilo del contenedor `.sheet` (p. ej. la separación entre páginas). */
  style?: CSSProperties;
}) {
  return (
    <div className="sheet" style={style}>
      <SheetProvider initial={initial} locale={locale}>
        <Page number={1} locale={locale} decoration={decoration?.[1]}>
          <ControlLayer page={1} render={render} />
        </Page>
        <Page number={2} locale={locale} decoration={decoration?.[2]}>
          <ControlLayer page={2} render={render} />
        </Page>
      </SheetProvider>
    </div>
  );
}
