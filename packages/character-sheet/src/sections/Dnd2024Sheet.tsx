"use client";

import type { CSSProperties } from "react";
import { CharacterSheet } from "../page/CharacterSheet";
import type { Field, SheetValues } from "../types";
import { Page1Decoration, renderPage1 } from "./page1";
import { Page2Decoration, renderPage2 } from "./page2";

const renderSheet = (field: Field) => (field.page === 1 ? renderPage1(field) : renderPage2(field));

/** La hoja D&D 2024 con el diseño propio de todas las secciones. Se puede usar desde un server component. */
export function Dnd2024Sheet({ initial, style }: { initial?: SheetValues; style?: CSSProperties }) {
  return (
    <CharacterSheet
      initial={initial}
      style={style}
      decoration={{ 1: <Page1Decoration />, 2: <Page2Decoration /> }}
      render={renderSheet}
    />
  );
}
