"use client";

import type { Locale, Localized } from "@repo/i18n";
import { useState, type CSSProperties, type ReactNode } from "react";
import type { CatalogPicker, CatalogViewer } from "../catalog";
import { FIELDS } from "../generated/fields.gen";
import { SheetPortraitProvider, SheetProvider, useSheet, useSheetLocale, useSheetPortrait, useSheetReadOnly } from "../state";
import type { FieldOptions, SheetValues } from "../types";
import { position } from "../measurements";
import { ControlLayer, type RenderField } from "./ControlLayer";
import { Page } from "./Page";

/** Claves de la página 3 (historia completa y tesoro). */
const EXTRA_PAGE_KEYS = FIELDS.filter((f) => f.page === 3).map((f) => f.key);

const ADD_EXTRA_PAGE: Localized = {
  es: "Agregar hoja de historia y tesoro",
  en: "Add backstory & treasure page",
  pt: "Adicionar página de história e tesouro",
};

/** Un nodo de React que dibuja algo: ni `null`, ni `undefined`, ni un booleano. */
const hasContent = (node: ReactNode): boolean => node != null && typeof node !== "boolean";

/**
 * Franja de la página 1 entre la cabecera y las columnas de atributos (las dos columnas de la izquierda), en pt:
 * ahí va `abilitiesAction`.
 */
const ABILITIES_ACTION_BOX = [11.5, 97, 198, 12] as const;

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
  portrait,
  abilitiesAction,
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
  /**
   * El retrato del personaje: va arriba a la derecha de la historia completa (página 3), en un recuadro de 2:3 que
   * tiene que llenar. Con retrato, la página 3 aparece aunque no tenga texto.
   */
  portrait?: ReactNode;
  /**
   * Algo que va arriba de las columnas de atributos (página 1), centrado sobre ellas: p. ej. el botón que abre el
   * editor de compra de puntos. La hoja solo lo ubica; usa `--sheet-pt` para escalar con la página.
   */
  abilitiesAction?: ReactNode;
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
          {hasContent(abilitiesAction) && (
            <div className="sheet-abilities-action" style={{ ...position(ABILITIES_ACTION_BOX), display: "flex", alignItems: "center", justifyContent: "center" }}>
              {abilitiesAction}
            </div>
          )}
        </Page>
        <Page number={2} locale={locale} decoration={decoration?.[2]}>
          <ControlLayer page={2} render={render} />
        </Page>
        <SheetPortraitProvider value={portrait ?? null}>
          <ExtraPage decoration={decoration?.[3]} render={render} />
        </SheetPortraitProvider>
      </SheetProvider>
    </div>
  );
}

/**
 * Página 3: historia completa y tesoro. Es para los casos extensos, así que solo aparece si alguno de sus campos
 * tiene texto o si el personaje tiene retrato (que va junto a la historia). Una vez visible no se esconde aunque se
 * borre todo (se vuelve a decidir al remontar la hoja). Sin nada de eso, en una hoja editable, queda un botón para
 * abrirla a mano.
 */
function ExtraPage({ decoration, render }: { decoration?: ReactNode; render?: RenderField }) {
  const { values } = useSheet();
  const locale = useSheetLocale();
  const readOnly = useSheetReadOnly();
  const [opened, setOpened] = useState(false);
  const portrait = useSheetPortrait();
  const filled =
    hasContent(portrait) ||
    EXTRA_PAGE_KEYS.some((key) => {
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
