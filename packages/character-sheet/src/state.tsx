"use client";

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { FieldValue, SheetValues } from "./types";

interface SheetContextValue {
  values: SheetValues;
  setValue: (key: string, value: FieldValue) => void;
}

const SheetContext = createContext<SheetContextValue | null>(null);

/** Idioma de la hoja. Separado del estado para que funcione también fuera de un SheetProvider (demos, tests). */
const SheetLocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Hoja de solo lectura (p. ej. un link compartido): `useField` ignora los cambios y los textos no se editan. */
const SheetReadOnlyContext = createContext(false);

/** Estado mínimo de la hoja. T8 suma derivados y overrides manuales sobre esto. */
export function SheetProvider({
  initial = {},
  locale = DEFAULT_LOCALE,
  onValuesChange,
  readOnly = false,
  children,
}: {
  initial?: SheetValues;
  /** Idioma de labels, nombres accesibles y decoración. Por defecto `es`. */
  locale?: Locale;
  /** Avisa cada vez que cambian los valores (también al montar), para que el padre pueda leer la hoja. */
  onValuesChange?: (values: SheetValues) => void;
  /** Solo lectura: se puede leer y copiar, pero ningún campo cambia. */
  readOnly?: boolean;
  children: ReactNode;
}) {
  const [values, setValues] = useState<SheetValues>(initial);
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
        <SheetContext.Provider value={ctx}>{children}</SheetContext.Provider>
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

/** Lee y escribe un campo. Fuera de un SheetProvider funciona sin estado (útil en demos). */
export function useField(key: string): [FieldValue | undefined, (v: FieldValue) => void] {
  const ctx = useContext(SheetContext);
  if (!ctx) return [undefined, () => {}];
  return [ctx.values[key], (v) => ctx.setValue(key, v)];
}

export function useSheet(): SheetContextValue {
  const ctx = useContext(SheetContext);
  if (!ctx) throw new Error("useSheet necesita un <SheetProvider>");
  return ctx;
}
