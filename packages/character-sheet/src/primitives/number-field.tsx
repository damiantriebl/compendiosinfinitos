"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { useField, useSheetLocale, useSheetReadOnly } from "../state";
import type { Field } from "../types";
import { alignCss, asText, fontSize, joinClasses, positionStyle, type Align } from "./controls-common";
import { bounds, format, isPartial, normalize, parse, stepped, type NumberFormat } from "./number-format";

export interface NumberFieldProps {
  field: Field;
  format: NumberFormat;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Borde inferior (línea de escritura). */
  line?: boolean;
  /** Alineación. Por defecto centrado. */
  align?: Align;
  /** Cuerpo de letra en pt. Por defecto, proporcional al alto del bbox (máx. 18), como `TextField number`. */
  size?: number;
  readOnly?: boolean;
  /** Ayuda al pasar el mouse (p. ej. por qué está en solo lectura). */
  title?: string;
  /** Si es false no aplica `position(field.bbox)`. Por defecto true. */
  positioned?: boolean;
  /** Aviso extra al cambiar el valor (además de escribirlo en la hoja). */
  onCommit?: (value: string) => void;
  className?: string;
  style?: CSSProperties;
}

/**
 * Campo numérico de la hoja: solo deja escribir lo que encaja en `format`; ↑/↓ suben o bajan un paso (Shift o
 * RePág/AvPág, diez), Ctrl+Inicio/Fin van al mínimo/máximo (Inicio/Fin solos mueven el cursor), y al salir se
 * acota al rango y se normaliza («3» → «+3»).
 * Es un `type="text"` con `role="spinbutton"`: así admite «+3» y «9 m», y no suma flechas nativas que se salgan
 * del recuadro del PDF.
 */
export function NumberField({
  field,
  format: fmt,
  ariaLabel,
  line = false,
  align = "center",
  size,
  readOnly = false,
  title,
  positioned = true,
  onCommit,
  className,
  style,
}: NumberFieldProps) {
  const [value, setValue] = useField(field.key);
  const locale = useSheetLocale();
  const sheetReadOnly = useSheetReadOnly();
  const locked = readOnly || sheetReadOnly;
  const text = asText(value);
  const range = bounds(fmt, locale);
  const current = parse(fmt, text, locale);
  const bodySize = size ?? Math.min(18, Math.max(8, field.bbox[3] * 0.62));

  const commit = (next: string) => {
    if (next === text) return;
    setValue(next);
    onCommit?.(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (locked) return;
    let next: string | undefined;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      next = stepped(fmt, text, e.key === "ArrowUp" ? 1 : -1, e.shiftKey ? 10 : 1, locale);
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      next = stepped(fmt, text, e.key === "PageUp" ? 1 : -1, 10, locale);
    } else if (e.key === "Home" && e.ctrlKey) {
      next = format(fmt, range.min, locale);
    } else if (e.key === "End" && e.ctrlKey) {
      next = format(fmt, range.max, locale);
    }
    if (next === undefined) return;
    e.preventDefault();
    commit(next);
  };

  return (
    <input
      type="text"
      inputMode={fmt.kind === "distance" ? "decimal" : "numeric"}
      role="spinbutton"
      name={field.key}
      data-pdf-id={field.pdfId || undefined}
      aria-label={ariaLabel ?? field.label}
      aria-valuemin={range.min}
      aria-valuemax={range.max}
      aria-valuenow={current}
      aria-valuetext={text || undefined}
      aria-readonly={locked || undefined}
      title={title}
      value={text}
      onChange={(e) => {
        if (isPartial(fmt, e.target.value, locale)) commit(e.target.value);
      }}
      onKeyDown={onKeyDown}
      onBlur={() => commit(normalize(fmt, text, locale))}
      readOnly={locked}
      autoComplete="off"
      spellCheck={false}
      className={joinClasses(
        "sheet-control",
        "sheet-field",
        "sheet-field--number",
        line && "sheet-field--line",
        className,
      )}
      style={{
        ...positionStyle(field, positioned),
        fontSize: fontSize(bodySize),
        textAlign: alignCss[align],
        ...style,
      }}
    />
  );
}
