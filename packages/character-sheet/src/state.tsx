"use client";

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CatalogPicker, CatalogViewer } from "./catalog";
import type { FieldOption, FieldOptions, FieldValue, SheetValues } from "./types";

interface SheetContextValue {
  values: SheetValues;
  setValue: (key: string, value: FieldValue) => void;
}

const SheetContext = createContext<SheetContextValue | null>(null);

/** Idioma de la hoja. Separado del estado para que funcione también fuera de un SheetProvider (demos, tests). */
const SheetLocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Hoja de solo lectura (p. ej. un link compartido): `useField` ignora los cambios y los textos no se editan. */
const SheetReadOnlyContext = createContext(false);

/** Opciones sugeridas por campo. Las pone quien monta la hoja (la hoja no conoce las tablas de reglas). */
const EMPTY_OPTIONS: FieldOptions = {};
const SheetOptionsContext = createContext<FieldOptions>(EMPTY_OPTIONS);
const NO_OPTIONS: readonly string[] = [];
const NO_CHOICES: readonly FieldOption[] = [];

/** Buscador de conjuros y dotes. Lo pone quien monta la hoja; sin él, esos campos son texto (`catalog.ts`). */
const CatalogPickerContext = createContext<CatalogPicker | undefined>(undefined);

/** Abre la tarjeta de un conjuro. Lo pone quien monta la hoja; sin él, las filas no muestran «Ver». */
const CatalogViewerContext = createContext<CatalogViewer | undefined>(undefined);

/**
 * El retrato del personaje, ya armado por quien monta la hoja (la imagen y lo que pase al tocarla). Va arriba a la
 * derecha de la historia completa, en la página 3; sin él, la hoja es solo vectores y texto.
 */
const SheetPortraitContext = createContext<ReactNode>(null);
export const SheetPortraitProvider = SheetPortraitContext.Provider;

/**
 * Estado de la hoja: valores planos por clave. Acá no se calcula nada: lo derivado (CA, PV, CD) llega ya escrito en
 * los valores (`Character.toSheetValues()` de @repo/rules).
 */
export function SheetProvider({
  initial = {},
  liveValues,
  locale = DEFAULT_LOCALE,
  onValuesChange,
  readOnly = false,
  options = EMPTY_OPTIONS,
  catalogPicker,
  catalogViewer,
  children,
}: {
  initial?: SheetValues;
  /**
   * Valores que llegan desde afuera mientras la hoja está montada (el generador, mientras escribe). Cada objeto nuevo
   * reemplaza el estado entero: es una instantánea, no un parche. El mismo objeto no se vuelve a aplicar.
   */
  liveValues?: SheetValues;
  /** Idioma de labels, nombres accesibles y decoración. Por defecto `es`. */
  locale?: Locale;
  /** Avisa cada vez que cambian los valores (también al montar), para que el padre pueda leer la hoja. */
  onValuesChange?: (values: SheetValues) => void;
  /** Solo lectura: se puede leer y copiar, pero ningún campo cambia. */
  readOnly?: boolean;
  /** Opciones sugeridas por campo (p. ej. `{ class: ["Bárbaro", …] }`): los combobox las muestran. */
  options?: FieldOptions;
  /** Buscador de conjuros y dotes: el nombre del conjuro pasa a buscar y aparece «Agregar dote». */
  catalogPicker?: CatalogPicker;
  /** Abre la tarjeta completa de un conjuro: las filas que apuntan a uno muestran «Ver» (también en solo lectura). */
  catalogViewer?: CatalogViewer;
  children: ReactNode;
}) {
  const [values, setValues] = useState<SheetValues>(liveValues ?? initial);
  // Se compara con la última aplicada durante el render (sin efecto): remontar 300 campos por cada pedazo que llega
  // del generador sería mucho más pesado.
  const [appliedLive, setAppliedLive] = useState(liveValues);
  if (liveValues !== appliedLive) {
    setAppliedLive(liveValues);
    if (liveValues) setValues(liveValues);
  }
  // El callback va en un ref: si el padre pasa una función nueva en cada render, no se vuelve a disparar.
  const onValuesChangeRef = useRef(onValuesChange);
  useEffect(() => {
    onValuesChangeRef.current = onValuesChange;
  });
  useEffect(() => {
    onValuesChangeRef.current?.(values);
  }, [values]);
  const setValue = useCallback(
    (key: string, value: FieldValue) => {
      if (!readOnly) setValues((v) => ({ ...v, [key]: value }));
    },
    [readOnly],
  );
  const ctx = useMemo(() => ({ values, setValue }), [values, setValue]);
  return (
    <SheetLocaleContext.Provider value={locale}>
      <SheetReadOnlyContext.Provider value={readOnly}>
        <SheetOptionsContext.Provider value={options}>
          <CatalogPickerContext.Provider value={catalogPicker}>
            <CatalogViewerContext.Provider value={catalogViewer}>
              <SheetContext.Provider value={ctx}>{children}</SheetContext.Provider>
            </CatalogViewerContext.Provider>
          </CatalogPickerContext.Provider>
        </SheetOptionsContext.Provider>
      </SheetReadOnlyContext.Provider>
    </SheetLocaleContext.Provider>
  );
}

/** Idioma de la hoja (el del `SheetProvider` más cercano; `es` si no hay ninguno). */
export function useSheetLocale(): Locale {
  return useContext(SheetLocaleContext);
}

/** Si la hoja es de solo lectura (`false` fuera de un SheetProvider). */
export function useSheetReadOnly(): boolean {
  return useContext(SheetReadOnlyContext);
}

/** Todas las opciones que pasó quien monta la hoja (p. ej. para armar listas que dependen de otro campo). */
export function useSheetOptions(): FieldOptions {
  return useContext(SheetOptionsContext);
}

/** El buscador de conjuros y dotes, si quien monta la hoja pasó uno. */
export function useCatalogPicker(): CatalogPicker | undefined {
  return useContext(CatalogPickerContext);
}

/** Quien abre la tarjeta de un conjuro, si quien monta la hoja pasó uno. */
export function useCatalogViewer(): CatalogViewer | undefined {
  return useContext(CatalogViewerContext);
}

/** El retrato del personaje, si quien monta la hoja pasó uno (`null` si no). */
export function useSheetPortrait(): ReactNode {
  return useContext(SheetPortraitContext);
}

/** Valores sugeridos para un campo (lista vacía si no hay). */
export function useFieldOptions(key: string): readonly string[] {
  const options = useContext(SheetOptionsContext)[key];
  return useMemo(() => (options ? options.map((o) => (typeof o === "string" ? o : o.value)) : NO_OPTIONS), [options]);
}

/** Opciones de un campo con su valor y su texto (lista vacía si no hay). */
export function useFieldChoices(key: string): readonly FieldOption[] {
  const options = useContext(SheetOptionsContext)[key];
  return useMemo(
    () => (options ? options.map((o) => (typeof o === "string" ? { value: o, label: o } : o)) : NO_CHOICES),
    [options],
  );
}

/** Lee y escribe un campo. Fuera de un SheetProvider funciona sin estado (útil en demos). */
export function useField(key: string): [FieldValue | undefined, (v: FieldValue) => void] {
  const ctx = useContext(SheetContext);
  if (!ctx) return [undefined, () => {}];
  return [ctx.values[key], (v) => ctx.setValue(key, v)];
}

/** Como `useSheet`, pero `null` fuera de un SheetProvider (controles que también se usan en demos). */
export function useOptionalSheet(): SheetContextValue | null {
  return useContext(SheetContext);
}

export function useSheet(): SheetContextValue {
  const ctx = useContext(SheetContext);
  if (!ctx) throw new Error("useSheet necesita un <SheetProvider>");
  return ctx;
}
