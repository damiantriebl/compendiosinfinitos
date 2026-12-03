"use client";

import type { CSSProperties } from "react";
import { useField, useSheetReadOnly } from "../state";
import type { Field } from "../types";
import { alignCss, asText, fontSize, joinClasses, positionStyle, type Align } from "./controls-common";

export interface TextFieldProps {
  field: Field;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Borde inferior (línea de escritura). */
  line?: boolean;
  /** Variante numérica: centrada, cifras tabulares, más grande. */
  number?: boolean;
  /** Alineación del texto. Por defecto izquierda (centro con `number`). */
  align?: Align;
  /** Cuerpo de letra en pt. Por defecto 8; con `number`, proporcional al alto del bbox (máx. 18). */
  size?: number;
  placeholder?: string;
  /** Caracteres válidos: si el texto nuevo no encaja, el cambio se ignora (p. ej. dados «3d10 + 2d6»). */
  accept?: RegExp;
  readOnly?: boolean;
  /** Ayuda al pasar el mouse. */
  title?: string;
  /** Si es false no aplica `position(field.bbox)` (lo ubica el contenedor). Por defecto true. */
  positioned?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** `<input>` transparente posicionado sobre el bbox del campo. */
export function TextField({
  field,
  ariaLabel,
  line = false,
  number = false,
  align,
  size,
  placeholder,
  accept,
  readOnly = false,
  title,
  positioned = true,
  className,
  style,
}: TextFieldProps) {
  const [value, setValue] = useField(field.key);
  const sheetReadOnly = useSheetReadOnly();
  const height = field.bbox[3];
  const bodySize = size ?? (number ? Math.min(18, Math.max(8, height * 0.62)) : 8);
  return (
    <input
      type="text"
      name={field.key}
      data-pdf-id={field.pdfId}
      aria-label={ariaLabel ?? field.label}
      value={asText(value)}
      onChange={(e) => {
        if (!accept || accept.test(e.target.value)) setValue(e.target.value);
      }}
      placeholder={placeholder}
      title={title}
      readOnly={readOnly || sheetReadOnly}
      autoComplete="off"
      spellCheck={!number}
      className={joinClasses(
        "sheet-control",
        "sheet-field",
        line && "sheet-field--line",
        number && "sheet-field--number",
        className,
      )}
      style={{
        ...positionStyle(field, positioned),
        fontSize: fontSize(bodySize),
        textAlign: alignCss[align ?? (number ? "center" : "left")],
        ...style,
      }}
    />
  );
}
