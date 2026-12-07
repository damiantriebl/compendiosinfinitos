/** Utilidades solo para tests de primitivas. */
import type { ReactNode } from "react";
import { SheetProvider, useSheet } from "../state";
import type { CatalogPicker } from "../catalog";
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
  liveValues,
  readOnly,
  options,
  catalogPicker,
}: {
  children: ReactNode;
  initial?: SheetValues;
  liveValues?: SheetValues;
  readOnly?: boolean;
  options?: FieldOptions;
  catalogPicker?: CatalogPicker;
}) {
  return (
    <SheetProvider
      initial={initial}
      liveValues={liveValues}
      readOnly={readOnly}
      options={options}
      catalogPicker={catalogPicker}
    >
      {children}
      <StateSpy />
    </SheetProvider>
  );
}
