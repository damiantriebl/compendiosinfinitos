"use client";

import type { Locale } from "@repo/i18n";
import type { CSSProperties, ReactNode } from "react";
import type { CatalogPicker, CatalogViewer } from "../catalog";
import { SheetProvider } from "../state";
import type { FieldOptions, SheetValues } from "../types";
import { ControlLayer, type RenderField } from "./ControlLayer";
import { Page } from "./Page";

/** La hoja completa: estado + las dos páginas, una debajo de la otra. */
export function CharacterSheet({
  initial,
  liveValues,
  locale,
  decoration,
  render,
  style,
  onValuesChange,
  readOnly,
  options,
  catalogPicker,
  catalogViewer,
}: {
  initial?: SheetValues;
  /** Instantáneas que reemplazan el estado mientras la hoja está montada (ver `SheetProvider`). */
  liveValues?: SheetValues;
  /** Avisa cada vez que cambian los valores de la hoja. */
  onValuesChange?: (values: SheetValues) => void;
  /** Idioma de labels, nombres accesibles y decoración. Por defecto `es`. */
  locale?: Locale;
  /** Decoración SVG por página (la agregan las secciones). Lee el idioma con `useSheetLocale()`. */
  decoration?: { 1?: ReactNode; 2?: ReactNode };
  render?: RenderField;
  /** Estilo del contenedor `.sheet` (p. ej. la separación entre páginas). */
  style?: CSSProperties;
  /** Solo lectura: para mostrar una hoja que no es de quien la mira. */
  readOnly?: boolean;
  /** Opciones sugeridas por campo (p. ej. las clases), para los combobox. */
  options?: FieldOptions;
  /** Buscador de conjuros y dotes; sin él, esos campos son texto. */
  catalogPicker?: CatalogPicker;
  /** Abre la tarjeta completa de un conjuro; sin él, las filas no muestran «Ver». */
  catalogViewer?: CatalogViewer;
}) {
  return (
    <div className="sheet" style={style}>
      <SheetProvider
        initial={initial}
        liveValues={liveValues}
        locale={locale}
        onValuesChange={onValuesChange}
        readOnly={readOnly}
        options={options}
        catalogPicker={catalogPicker}
        catalogViewer={catalogViewer}
      >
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
