"use client";

import type { Locale } from "@repo/i18n";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { useField, useSheetLocale, useSheetReadOnly } from "../state";
import { FIELDS } from "../generated/fields.gen";
import { accessibleName } from "../localization";
import { position, pt } from "../measurements";
import type { Field } from "../types";

/**
 * Render alternativo por campo: devolver `undefined` deja el control genérico. Recibe el idioma de la hoja
 * (`render` no es un componente y no puede leer el contexto).
 */
export type RenderField = (field: Field, locale: Locale) => ReactNode | undefined;

/**
 * Coloca todos los campos de una página en su bbox. Por defecto usa controles genéricos
 * (input / textarea / checkbox); `render` permite que una sección dibuje los suyos.
 */
export function ControlLayer({ page, render }: { page: 1 | 2 | 3; render?: RenderField }) {
  const locale = useSheetLocale();
  return (
    <>
      <style href="sheet-generic-controls" precedence="default">
        {GENERIC_CSS}
      </style>
      {FIELDS.filter((f) => f.page === page).map((field) => {
        const custom = render?.(field, locale);
        return custom !== undefined ? (
          <Fragment key={field.key}>{custom}</Fragment>
        ) : (
          <GenericControl key={field.key} field={field} />
        );
      })}
    </>
  );
}

/** Tamaño de letra en pt según el alto del campo (texto de una línea). */
const fontPt = (height: number) => Math.min(Math.max(height * 0.7, 6), 14);

/** Control genérico de un campo, posicionado en su bbox y conectado al estado. */
export function GenericControl({ field }: { field: Field }) {
  const [value, setValue] = useField(field.key);
  const locale = useSheetLocale();
  const readOnly = useSheetReadOnly();
  const common = {
    name: field.key,
    "data-pdf-id": field.pdfId,
    "aria-label": accessibleName(field, locale),
  };

  if (field.type === "checkbox") {
    return (
      <input
        {...common}
        type="checkbox"
        className="sheet-control sheet-checkbox"
        data-shape={field.shape}
        style={position(field.bbox)}
        checked={value === true}
        onChange={(e) => setValue(e.target.checked)}
      />
    );
  }

  const text = typeof value === "string" ? value : "";
  if (field.multiline) {
    return (
      <textarea
        {...common}
        className="sheet-control sheet-text sheet-text--area"
        style={{ ...position(field.bbox), fontSize: pt(7), lineHeight: pt(10) }}
        value={text}
        readOnly={readOnly}
        onChange={(e) => setValue(e.target.value)}
      />
    );
  }
  const style: CSSProperties = { ...position(field.bbox), fontSize: pt(fontPt(field.bbox[3])) };
  return (
    <input
      {...common}
      type="text"
      className="sheet-control sheet-text"
      style={style}
      value={text}
      readOnly={readOnly}
      onChange={(e) => setValue(e.target.value)}
    />
  );
}

/*
 * Estilo mínimo de los controles genéricos: legible, sin pretender el diseño final.
 * La base va en `:where()` (especificidad 0) porque este <style> se inyecta después de primitives.css:
 * con `.sheet-control` a secas pisaba `.sheet-field--line`, `.sheet-field` (line-height) y demás en los controles propios.
 */
const GENERIC_CSS = `
:where(.sheet-control) {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 0;
  outline: none;
}
.sheet-text {
  padding: 0 calc(1.5 * var(--sheet-pt));
  border-bottom: 1px solid var(--sheet-line, #8c8c8c);
  font-size: calc(8 * var(--sheet-pt));
}
.sheet-text--area {
  resize: none;
  overflow: auto;
  padding: calc(2 * var(--sheet-pt));
  border: 1px solid var(--sheet-line-soft, #c9c9c9);
}
.sheet-text:focus-visible { background: color-mix(in srgb, var(--sheet-focus, #fff1b8) 30%, transparent); }
.sheet-checkbox {
  appearance: none;
  cursor: pointer;
  border: 1px solid var(--sheet-ink, #1a1a1a);
  background: transparent;
}
.sheet-checkbox[data-shape="circle"] { border-radius: 50%; }
.sheet-checkbox[data-shape="diamond"] {
  border: 0;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  background: var(--sheet-line-soft, #c9c9c9);
}
.sheet-checkbox:checked { background: var(--sheet-ink, #1a1a1a); }
.sheet-checkbox:focus-visible { outline: 2px solid var(--sheet-focus, #fff1b8); outline-offset: 1px; }
`;
