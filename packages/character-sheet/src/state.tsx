"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { FieldValue, SheetValues } from "./types";

interface SheetContextValue {
  values: SheetValues;
  setValue: (key: string, value: FieldValue) => void;
}

const SheetContext = createContext<SheetContextValue | null>(null);

/** Estado mínimo de la hoja. T8 suma derivados y overrides manuales sobre esto. */
export function SheetProvider({
  initial = {},
  children,
}: {
  initial?: SheetValues;
  children: ReactNode;
}) {
  const [values, setValues] = useState<SheetValues>(initial);
  const setValue = useCallback(
    (key: string, value: FieldValue) => setValues((v) => ({ ...v, [key]: value })),
    [],
  );
  const ctx = useMemo(() => ({ values, setValue }), [values, setValue]);
  return <SheetContext.Provider value={ctx}>{children}</SheetContext.Provider>;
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
