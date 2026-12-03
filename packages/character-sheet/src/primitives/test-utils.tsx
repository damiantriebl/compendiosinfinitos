/** Utilidades solo para tests de primitivas. */
import type { ReactNode } from "react";
import { SheetProvider, useSheet } from "../state";
import type { Field, FieldOptions, SheetValues } from "../types";

export const testField = (partial: Partial<Field> = {}): Field => ({
  key: "test",
  label: "Campo de prueba",
  type: "text",
  multiline: false,
  pdfId: "text_test",
  bbox: [10, 20, 100, 12],
  page: 1,
  section: "tests",
  ...partial,
});

/** Vuelca el estado de la hoja en un `<pre>` para poder leerlo desde el test. */
function StateSpy() {
  const { values } = useSheet();
  return <pre data-testid="state">{JSON.stringify(values)}</pre>;
}

export function WithSheet({
  children,
  initial,
  readOnly,
  options,
}: {
  children: ReactNode;
  initial?: SheetValues;
  readOnly?: boolean;
  options?: FieldOptions;
}) {
  return (
    <SheetProvider initial={initial} readOnly={readOnly} options={options}>
      {children}
      <StateSpy />
    </SheetProvider>
  );
}
