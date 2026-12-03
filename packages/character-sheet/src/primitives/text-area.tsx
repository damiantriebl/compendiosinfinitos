"use client";

import type { Localized } from "@repo/i18n";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useField, useSheetLocale, useSheetReadOnly } from "../state";
import type { Field } from "../types";
import { alignCss, asText, fontSize, joinClasses, positionStyle, type Align } from "./controls-common";

/** Aviso de texto desbordado, por idioma. */
export const OVERFLOW_TEXTS: Localized = {
  es: "El texto no entra en la caja",
  en: "The text does not fit in the box",
  pt: "O texto não cabe na caixa",
};
/** El aviso en español (idioma por defecto). */
export const OVERFLOW_TEXT = OVERFLOW_TEXTS.es;

export interface TextAreaProps {
  field: Field;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Renglones con borde inferior en cada línea (en lugar de fondo liso). */
  line?: boolean;
  align?: Align;
  /** Cuerpo de letra en pt. Por defecto 7. */
  size?: number;
  placeholder?: string;
  readOnly?: boolean;
  /** Si es false no aplica `position(field.bbox)`. Por defecto true. */
  positioned?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * `<textarea>` transparente sobre el bbox, sin redimensionar. Si el contenido no entra
 * (scrollHeight > clientHeight) muestra una marca discreta en la esquina inferior derecha.
 */
export function TextArea({
  field,
  ariaLabel,
  line = false,
  align = "left",
  size = 7,
  placeholder,
  readOnly = false,
  positioned = true,
  className,
  style,
}: TextAreaProps) {
  const [value, setValue] = useField(field.key);
  const sheetReadOnly = useSheetReadOnly();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [overflows, setOverflows] = useState(false);
  const noticeId = useId();
  const overflowText = OVERFLOW_TEXTS[useSheetLocale()];
  const text = asText(value);

  // Se mide al cambiar el texto y cuando cambia el tamaño de la caja (la página escala con el ancho).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  return (
    <div
      className={joinClasses("sheet-area", overflows && "sheet-area--overflow", className)}
      style={{ ...positionStyle(field, positioned), ...style }}
    >
      <textarea
        ref={ref}
        name={field.key}
        data-pdf-id={field.pdfId}
        aria-label={ariaLabel ?? field.label}
        aria-describedby={overflows ? noticeId : undefined}
        value={text}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly || sheetReadOnly}
        className={joinClasses("sheet-control", "sheet-area__text", line && "sheet-area__text--ruled")}
        style={{ fontSize: fontSize(size), textAlign: alignCss[align] }}
      />
      {overflows && (
        <span id={noticeId} className="sheet-area__overflow" title={overflowText}>
          <span className="sheet-visually-hidden">{overflowText}</span>
        </span>
      )}
    </div>
  );
}
