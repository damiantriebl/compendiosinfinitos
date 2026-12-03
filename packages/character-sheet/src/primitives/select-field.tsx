"use client";

import type { CSSProperties } from "react";
import { useField, useFieldChoices, useSheetReadOnly } from "../state";
import type { Field, FieldOption } from "../types";
import { alignCss, asText, fontSize, joinClasses, positionStyle, type Align } from "./controls-common";

export interface SelectFieldProps {
  field: Field;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Opciones; por defecto, las del `SheetProvider` para `field.key`. */
  options?: readonly FieldOption[];
  /** Texto de la opción vacía (para borrar el campo). */
  emptyLabel?: string;
  /** Borde inferior (línea de escritura). */
  line?: boolean;
  align?: Align;
  /** Cuerpo de letra en pt. Por defecto 8. */
  size?: number;
  /** Variante numérica (cifras tabulares, más peso), para los recuadros de estadísticas. */
  number?: boolean;
  /** Si es false no aplica `position(field.bbox)`. Por defecto true. */
  positioned?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Lista cerrada sobre el recuadro del campo: tamaño, alineamiento, atributo de lanzamiento. En la hoja se ve el
 * valor («M», «SAB»); al abrirla, el nombre completo («Mediano», «Sabiduría»). Es un `<select>` nativo, invisible,
 * encima del texto: teclado, lector de pantalla y móvil funcionan como siempre.
 * Un valor que no está en la lista (de una hoja vieja) se conserva como opción más, para no perderlo.
 */
export function SelectField({
  field,
  ariaLabel,
  options: ownOptions,
  emptyLabel = "—",
  line = false,
  align = "center",
  size = 8,
  number = false,
  positioned = true,
  className,
  style,
}: SelectFieldProps) {
  const [value, setValue] = useField(field.key);
  const sheetOptions = useFieldChoices(field.key);
  const readOnly = useSheetReadOnly();
  const options = ownOptions ?? sheetOptions;
  const text = asText(value);
  const known = options.some((o) => o.value === text);
  return (
    <span
      className={joinClasses(
        "sheet-select",
        "sheet-field",
        line && "sheet-field--line",
        number && "sheet-field--number",
        className,
      )}
      style={{ ...positionStyle(field, positioned), fontSize: fontSize(size), textAlign: alignCss[align], ...style }}
    >
      <span className="sheet-select__value" aria-hidden>
        {text}
      </span>
      <select
        name={field.key}
        data-pdf-id={field.pdfId || undefined}
        aria-label={ariaLabel ?? field.label}
        value={text}
        disabled={readOnly}
        onChange={(e) => setValue(e.target.value)}
        className="sheet-control sheet-select__input"
      >
        <option value="">{emptyLabel}</option>
        {!known && text && <option value={text}>{text}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label === o.value ? o.label : `${o.label} (${o.value})`}
          </option>
        ))}
      </select>
    </span>
  );
}
