"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Markdown from "react-markdown";
import { useField, useSheetLocale, useSheetReadOnly } from "../state";
import type { Field } from "../types";
import { asText, fontSize, joinClasses, positionStyle } from "./controls-common";
import { OVERFLOW_TEXTS } from "./text-area";

/** Lo único que se dibuja del Markdown: texto con formato, títulos y listas. Nada de links, imágenes ni HTML. */
const ALLOWED_ELEMENTS = ["p", "strong", "em", "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "hr", "br"];

export interface MarkdownAreaProps {
  field: Field;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Cuerpo de letra en pt. Por defecto 7. */
  size?: number;
  readOnly?: boolean;
  /**
   * Un recuadro de 2:3 arriba a la derecha (el retrato del personaje), que el contenido tiene que llenar. El texto
   * formateado lo rodea; mientras se edita, el textarea se angosta y queda a su izquierda.
   */
  inset?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Texto largo en Markdown (la historia): se ve formateado y, al hacer foco, se edita el texto crudo.
 *
 * El `<textarea>` siempre está en el DOM con su `name` (lo leen el guardado, el export y los e2e); mientras no se
 * edita queda transparente debajo de la vista formateada, y un clic en la vista lo enfoca. En solo lectura se ve
 * siempre formateado. Vacío y editable, se ve el textarea: se puede escribir directo.
 *
 * Como `TextArea`, marca la esquina si lo que se ve (la vista o el textarea) no entra en la caja: en pantalla se
 * puede desplazar, pero al imprimir se corta.
 *
 * El recuadro (`inset`) se dibuja una sola vez, fuera de la vista: así no se remonta al pasar de leer a editar (un
 * clic sobre él no se pierde) y queda a la vista de los lectores de pantalla, que a la vista formateada no la leen.
 * Dentro de la vista, un hueco flotante del mismo tamaño corre el texto; si la vista se desplaza, el recuadro la
 * acompaña.
 */
export function MarkdownArea({ field, ariaLabel, size = 7, readOnly = false, inset, className, style }: MarkdownAreaProps) {
  const [value, setValue] = useField(field.key);
  const sheetReadOnly = useSheetReadOnly();
  const ref = useRef<HTMLTextAreaElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const insetRef = useRef<HTMLDivElement>(null);
  const hasInset = inset != null && typeof inset !== "boolean";
  const [editing, setEditing] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const noticeId = useId();
  const overflowText = OVERFLOW_TEXTS[useSheetLocale()];
  const text = asText(value);
  const locked = readOnly || sheetReadOnly;
  const rendered = text.trim() !== "" && (locked || !editing);

  // Se mide lo que se ve, al cambiar el texto o la vista y cuando cambia el tamaño de la caja (la página escala).
  useEffect(() => {
    const el = rendered ? viewRef.current : ref.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, rendered, hasInset]);

  // Sin vista (se está editando o no hay texto) no hay desplazamiento que acompañar: el recuadro vuelve a su lugar.
  useEffect(() => {
    if (!rendered && insetRef.current) insetRef.current.style.translate = "";
  }, [rendered]);

  return (
    <div
      className={joinClasses(
        "sheet-area",
        "sheet-markdown",
        hasInset && "sheet-markdown--inset",
        overflows && "sheet-area--overflow",
        className,
      )}
      style={{ ...positionStyle(field, true), ...style }}
    >
      <textarea
        ref={ref}
        name={field.key}
        data-pdf-id={field.pdfId}
        aria-label={ariaLabel ?? field.label}
        aria-describedby={overflows ? noticeId : undefined}
        value={text}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setEditing(true)}
        onBlur={() => setEditing(false)}
        readOnly={locked}
        className={joinClasses("sheet-control", "sheet-area__text", rendered && "sheet-markdown__source--hidden")}
        style={{ fontSize: fontSize(size) }}
      />
      {rendered && (
        // La vista repite lo que ya dice el textarea: los lectores de pantalla leen el textarea.
        <div
          ref={viewRef}
          aria-hidden="true"
          data-testid={`${field.key}-markdown`}
          className={joinClasses("sheet-area__text", "sheet-markdown__view", locked && "sheet-markdown__view--locked")}
          style={{ fontSize: fontSize(size) }}
          onClick={() => {
            if (!locked) ref.current?.focus();
          }}
          onScroll={(e) => {
            if (insetRef.current) insetRef.current.style.translate = `0 ${-e.currentTarget.scrollTop}px`;
          }}
        >
          {hasInset && <span className="sheet-markdown__gap" />}
          <Markdown allowedElements={ALLOWED_ELEMENTS} unwrapDisallowed skipHtml>
            {text}
          </Markdown>
        </div>
      )}
      {hasInset && (
        <div ref={insetRef} className="sheet-markdown__inset">
          {inset}
        </div>
      )}
      {overflows && (
        <span id={noticeId} className="sheet-area__overflow" title={overflowText}>
          <span className="sheet-visually-hidden">{overflowText}</span>
        </span>
      )}
    </div>
  );
}
