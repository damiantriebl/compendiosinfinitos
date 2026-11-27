"use client";

import type { CSSProperties, ReactNode } from "react";
import { SheetProvider } from "../state";
import type { SheetValues } from "../types";
import { ControlLayer, type RenderField } from "./ControlLayer";
import { Page } from "./Page";

/** La hoja completa: estado + las dos páginas, una debajo de la otra. */
export function CharacterSheet({
  initial,
  decoration,
  render,
  style,
}: {
  initial?: SheetValues;
  /** Decoración SVG por página (la agregan las secciones). */
  decoration?: { 1?: ReactNode; 2?: ReactNode };
  render?: RenderField;
  /** Estilo del contenedor `.sheet` (p. ej. la separación entre páginas). */
  style?: CSSProperties;
}) {
  return (
    <div className="sheet" style={style}>
      <SheetProvider initial={initial}>
        <Page number={1} decoration={decoration?.[1]}>
          <ControlLayer page={1} render={render} />
        </Page>
        <Page number={2} decoration={decoration?.[2]}>
          <ControlLayer page={2} render={render} />
        </Page>
      </SheetProvider>
    </div>
  );
}
