"use client";

import type { Locale } from "@repo/i18n";
import type { CSSProperties, ReactNode } from "react";
import type { CatalogPicker, CatalogViewer } from "../catalog";
import { CharacterSheet } from "../page/CharacterSheet";
import type { Field, FieldOptions, SheetValues } from "../types";
import { Page1Decoration, renderPage1 } from "./page1";
import { Page2Decoration, renderPage2 } from "./page2";
import { Page3Decoration, renderPage3 } from "./page3";

const renderSheet = (field: Field, locale: Locale) =>
  field.page === 1 ? renderPage1(field, locale) : field.page === 2 ? renderPage2(field, locale) : renderPage3(field, locale);

/**
 * La hoja D&D 2024 con el diseño propio de todas las secciones. Se puede usar desde un server component.
 * `locale` (por defecto `es`) traduce labels, nombres accesibles y la decoración.
 */
export function Dnd2024Sheet({
  initial,
  liveValues,
  locale,
  style,
  onValuesChange,
  readOnly,
  options,
  catalogPicker,
  catalogViewer,
  portrait,
  abilitiesAction,
}: {
  initial?: SheetValues;
  /** Lo que manda el generador mientras escribe: cada objeto nuevo reemplaza la hoja (ver `SheetProvider`). */
  liveValues?: SheetValues;
  locale?: Locale;
  style?: CSSProperties;
  /** Avisa cada vez que cambian los valores (p. ej. para mandar lo cargado al generador). */
  onValuesChange?: (values: SheetValues) => void;
  /** Solo lectura: se ve y se copia, pero no se edita (p. ej. un link compartido). */
  readOnly?: boolean;
  /** Opciones sugeridas por campo: `{ class: classNames(locale) }` convierte la clase en un desplegable. */
  options?: FieldOptions;
  /**
   * Buscador de conjuros y dotes (`catalog.ts`): el nombre del conjuro busca y aparece «Agregar dote». Son
   * funciones, así que solo se pasa desde un client component.
   */
  catalogPicker?: CatalogPicker;
  /**
   * Abre la tarjeta completa de un conjuro (`catalog.ts`): las filas que apuntan a uno muestran «Ver», también en
   * solo lectura. Como el buscador, solo se pasa desde un client component.
   */
  catalogViewer?: CatalogViewer;
  /**
   * El retrato del personaje, ya armado (la imagen y lo que pase al tocarla): va arriba a la derecha de la historia
   * completa, en un recuadro de 2:3, y hace aparecer la página 3 aunque no tenga texto.
   */
  portrait?: ReactNode;
  /** Va arriba de las columnas de atributos, en la página 1 (p. ej. el botón de la compra de puntos). */
  abilitiesAction?: ReactNode;
}) {
  return (
    <CharacterSheet
      initial={initial}
      liveValues={liveValues}
      onValuesChange={onValuesChange}
      readOnly={readOnly}
      options={options}
      catalogPicker={catalogPicker}
      catalogViewer={catalogViewer}
      portrait={portrait}
      abilitiesAction={abilitiesAction}
      locale={locale}
      style={style}
      decoration={{ 1: <Page1Decoration />, 2: <Page2Decoration />, 3: <Page3Decoration /> }}
      render={renderSheet}
    />
  );
}
