"use client";

/**
 * Página 3, propia (no está en el PDF oficial): la historia completa en Markdown arriba (con el retrato del
 * personaje a la derecha, si tiene) y el tesoro abajo, en tres columnas (objetos mágicos, pociones y pergaminos). Solo
 * aparece cuando hace falta (`CharacterSheet`).
 *
 * Mismo lenguaje que la columna derecha de la página 2: marco doble biselado, título arriba y la grilla de puntos
 * detrás del texto. Los marcos envuelven los bbox del mapa con el mismo margen.
 */
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n";
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName, sectionText } from "../../localization";
import { SheetDefs } from "../../primitives";
import { Box, Heading } from "../../primitives/decoration";
import { Grid } from "../../primitives/grid";
import { MarkdownArea } from "../../primitives/markdown-area";
import { decorative } from "../../primitives/svg-common";
import { TextArea } from "../../primitives/text-area";
import { useSheetLocale, useSheetPortrait } from "../../state";
import type { Field } from "../../types";

/** Claves de la página 3 (`dnd-2024-sheet.map.json`). */
export const PAGE_3_KEYS = ["chronicle", "magic_items", "potions", "scrolls"] as const satisfies readonly FieldKey[];
const LOOT_KEYS = ["magic_items", "potions", "scrolls"] as const satisfies readonly FieldKey[];

/** Margen del marco alrededor del bbox: a los lados y arriba (donde va el título). */
const PAD_X = 4.5;
const PAD_TOP = 22;
const PAD_BOTTOM = 5;

function Frame({ fieldKey }: { fieldKey: FieldKey }) {
  const locale = useSheetLocale();
  const [x, y, w, h] = FIELDS_BY_KEY[fieldKey].bbox;
  const frame = { x: x - PAD_X, y: y - PAD_TOP, w: w + 2 * PAD_X, h: h + PAD_TOP + PAD_BOTTOM };
  return (
    <g className={`sheet-${fieldKey.replace("_", "-")}`}>
      <Box {...frame} bevel={6} double />
      <Heading x={frame.x} y={frame.y} w={frame.w} text={sectionText(fieldKey, locale).title} size={7} baseline={11} />
      <g {...decorative}>
        <Grid x={x} y={y} w={w} h={h} />
      </g>
    </g>
  );
}

/** Decoración SVG completa de la página 3. */
export function Page3Decoration() {
  return (
    <>
      <SheetDefs />
      <g className="sheet-page3">
        {PAGE_3_KEYS.map((key) => (
          <Frame key={key} fieldKey={key} />
        ))}
      </g>
    </>
  );
}

const LOOT_SET: ReadonlySet<string> = new Set(LOOT_KEYS);

/**
 * La historia completa. Si el personaje tiene retrato, va en el recuadro de arriba a la derecha y el texto lo rodea.
 * 8 pt en una caja de 570 × 568 pt: entran unas 600 palabras con sus títulos, o unas 480 con el retrato (el prompt
 * pide 350–450).
 */
function Chronicle({ field, ariaLabel }: { field: Field; ariaLabel: string }) {
  return <MarkdownArea field={field} ariaLabel={ariaLabel} size={8} inset={useSheetPortrait()} />;
}

/** Control de cada campo de la página 3; `undefined` para los de otras páginas. */
export function renderPage3(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  if (field.page !== 3) return undefined;
  const aria = accessibleName(field, locale);
  if (field.key === "chronicle") return <Chronicle field={field} ariaLabel={aria} />;
  // Tesoro: una línea por ítem. Con full equipado son 4 como mucho; la caja deja lugar para unas 11.
  if (LOOT_SET.has(field.key)) return <TextArea field={field} ariaLabel={aria} size={7.5} />;
  return undefined;
}
