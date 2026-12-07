"use client";

import type { Locale, Localized } from "@repo/i18n";
import { useState, type CSSProperties, type ReactNode } from "react";
import type { CatalogPicker, CatalogViewer } from "../catalog";
import { FIELDS } from "../generated/fields.gen";
import { SheetProvider, useSheet, useSheetLocale, useSheetReadOnly } from "../state";
import type { FieldOptions, SheetValues } from "../types";
import { ControlLayer, type RenderField } from "./ControlLayer";
import { Page } from "./Page";

/** Claves de la página 3 (historia completa y tesoro). */
const EXTRA_PAGE_KEYS = FIELDS.filter((f) => f.page === 3).map((f) => f.key);

const ADD_EXTRA_PAGE: Localized = {
  es: "Agregar hoja de historia y tesoro",
  en: "Add backstory & treasure page",
  pt: "Adicionar página de história e tesouro",
};

/** La hoja completa: estado + las páginas, una debajo de la otra. La 3 solo cuando hace falta (`ExtraPage`). */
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
  decoration?: { 1?: ReactNode; 2?: ReactNode; 3?: ReactNode };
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
        <ExtraPage decoration={decoration?.[3]} render={render} />
      </SheetProvider>
    </div>
  );
}

/**
 * Página 3: historia completa y tesoro. Es para los casos extensos, así que solo aparece si alguno de sus campos
 * tiene texto. Una vez visible no se esconde aunque se borre todo (se vuelve a decidir al remontar la hoja). Sin
 * texto, en una hoja editable, queda un botón para abrirla a mano.
 */
function ExtraPage({ decoration, render }: { decoration?: ReactNode; render?: RenderField }) {
  const { values } = useSheet();
  const locale = useSheetLocale();
  const readOnly = useSheetReadOnly();
  const [opened, setOpened] = useState(false);
  const filled = EXTRA_PAGE_KEYS.some((key) => {
    const value = values[key];
    return typeof value === "string" && value.trim() !== "";
  });
  // Se marca durante el render (como `appliedLive` en `SheetProvider`): así la página no parpadea al vaciarse.
  if (filled && !opened) setOpened(true);
  if (!filled && !opened) {
    if (readOnly) return null;
    return (
      <button type="button" className="sheet-add-page" onClick={() => setOpened(true)}>
        {ADD_EXTRA_PAGE[locale]}
      </button>
    );
  }
  return (
    <Page number={3} locale={locale} decoration={decoration}>
      <ControlLayer page={3} render={render} />
    </Page>
  );
}
