"use client";

/**
 * Campo de texto con desplegable de opciones (patrón combobox de ARIA): se elige de la lista o se escribe
 * cualquier otra cosa. Con `multi`, el valor es una lista «A 3 / B 2» (la clase en multiclase): la lista
 * filtra y reemplaza solo el último tramo, y el botón «+» agrega un tramo nuevo.
 */
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useField, useFieldOptions, useSheetReadOnly } from "../state";
import type { Field } from "../types";
import { asText, fontSize, joinClasses, positionStyle } from "./controls-common";

/* -------------------------------------------------------- tramos «A 3 / B 2» */

const SEPARATOR = " / ";
/** Un tramo con nivel al final: «Guerrero 3». */
const WITH_LEVEL = /^(.*?)\s+(\d+)$/;

/** Texto del último tramo («Mago 1» en «Guerrero 3 / Mago 1»), sin espacios en las puntas. */
export function lastSegment(value: string): string {
  return value.slice(value.lastIndexOf("/") + 1).trim();
}

/** Nombre del último tramo, sin su nivel: es lo que filtra la lista. */
export const lastSegmentName = (value: string): string => {
  const segment = lastSegment(value);
  return WITH_LEVEL.exec(segment)?.[1] ?? segment;
};

/**
 * Pone `name` en el último tramo. Conserva su nivel si lo tenía; en una lista, un tramo sin nivel queda en 1
 * («Guerrero 3 / » + Mago → «Guerrero 3 / Mago 1»). Con un solo tramo sin nivel, queda solo el nombre.
 */
export function replaceLastSegment(value: string, name: string): string {
  const cut = value.lastIndexOf("/");
  const head = cut < 0 ? "" : value.slice(0, cut).trimEnd() + SEPARATOR;
  const level = WITH_LEVEL.exec(lastSegment(value))?.[2] ?? (cut < 0 ? undefined : "1");
  return head + (level ? `${name} ${level}` : name);
}

/**
 * Agrega un tramo vacío al final para elegir el siguiente. Los tramos sin nivel lo reciben: el primero, `level`
 * (el nivel de la hoja); los demás, 1. Con el valor vacío no hay nada que agregar y devuelve "".
 */
export function appendSegment(value: string, level = "1"): string {
  const parts = value.split("/").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return "";
  const withLevels = parts.map((p, i) => (WITH_LEVEL.test(p) ? p : `${p} ${i === 0 ? level : "1"}`));
  return withLevels.join(SEPARATOR) + SEPARATOR;
}

/** Para comparar sin mayúsculas ni tildes. */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/* ---------------------------------------------------------------- control */

export interface ComboFieldProps {
  field: Field;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Opciones; por defecto, las del `SheetProvider` para `field.key`. Sin opciones es un campo de texto común. */
  options?: readonly string[];
  /** Valor en tramos «A 3 / B 2»: la lista cambia el último tramo y aparece el botón «+». */
  multi?: boolean;
  /** Campo de la hoja con el nivel que recibe el primer tramo al agregar otro (con `multi`). */
  levelKey?: string;
  /** Nombre accesible del botón que abre la lista. */
  toggleLabel?: string;
  /** Nombre accesible del botón «+» (con `multi`). */
  addLabel?: string;
  /** Cuerpo de letra en pt. Por defecto 8. */
  size?: number;
  /** Borde inferior (línea de escritura). */
  line?: boolean;
  /** Si es false no aplica `position(field.bbox)` (lo ubica el contenedor). Por defecto true. */
  positioned?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function ComboField({
  field,
  ariaLabel,
  options: ownOptions,
  multi = false,
  levelKey,
  toggleLabel = "Ver opciones",
  addLabel = "Agregar",
  size = 8,
  line = false,
  positioned = true,
  className,
  style,
}: ComboFieldProps) {
  const [value, setValue] = useField(field.key);
  const [level] = useField(levelKey ?? "");
  const sheetOptions = useFieldOptions(field.key);
  const options = ownOptions ?? sheetOptions;
  const readOnly = useSheetReadOnly();
  const text = asText(value);

  const [open, setOpen] = useState(false);
  /** `null`: se abrió sin escribir y se ven todas las opciones. Si no, el texto que filtra. */
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optionId = (i: number) => `${listId}-${i}`;

  const interactive = !readOnly && options.length > 0;
  const shown = query ? options.filter((o) => fold(o).includes(fold(query))) : options;
  const expanded = interactive && open && shown.length > 0;

  const show = (filter: string | null) => {
    setQuery(filter);
    setActive(-1);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const choose = (name: string) => {
    setValue(multi ? replaceLastSegment(text, name) : name);
    close();
    input.current?.focus();
  };
  const add = () => {
    const next = appendSegment(text, asText(level) || "1");
    if (next) setValue(next);
    show(null);
    input.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!interactive) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!expanded) {
        show(null);
        return;
      }
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + shown.length) % shown.length);
    } else if (e.key === "Enter" && expanded && active >= 0) {
      e.preventDefault();
      choose(shown[active]!);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      close();
    }
  };

  return (
    <div
      className={joinClasses("sheet-combo", expanded && "sheet-combo--open", className)}
      data-multi={multi || undefined}
      style={{ ...positionStyle(field, positioned), ...style }}
    >
      <input
        ref={input}
        type="text"
        name={field.key}
        data-pdf-id={field.pdfId || undefined}
        aria-label={ariaLabel ?? field.label}
        role={interactive ? "combobox" : undefined}
        aria-autocomplete={interactive ? "list" : undefined}
        aria-expanded={interactive ? expanded : undefined}
        aria-controls={interactive ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        value={text}
        onChange={(e) => {
          setValue(e.target.value);
          if (interactive) show(multi ? lastSegmentName(e.target.value) : e.target.value.trim());
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
        readOnly={readOnly}
        autoComplete="off"
        spellCheck
        className={joinClasses("sheet-control", "sheet-field", "sheet-combo__input", line && "sheet-field--line")}
        style={{ fontSize: fontSize(size) }}
      />
      {interactive && (
        <span className="sheet-combo__buttons">
          {multi && (
            <button
              type="button"
              className="sheet-control sheet-combo__button sheet-combo__add"
              aria-label={addLabel}
              title={addLabel}
              disabled={!text.trim()}
              // Sin robar el foco: así el input no se cierra con `blur` antes del clic.
              onMouseDown={(e) => e.preventDefault()}
              onClick={add}
            />
          )}
          <button
            type="button"
            tabIndex={-1}
            className="sheet-control sheet-combo__button sheet-combo__toggle"
            aria-label={toggleLabel}
            title={toggleLabel}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (expanded) close();
              else show(null);
              input.current?.focus();
            }}
          />
        </span>
      )}
      {interactive && (
        <ul id={listId} role="listbox" aria-label={ariaLabel ?? field.label} className="sheet-combo__list" hidden={!expanded}>
          {shown.map((option, i) => (
            <li
              key={option}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              className="sheet-combo__option"
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(option)}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
