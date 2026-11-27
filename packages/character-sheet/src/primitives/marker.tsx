"use client";

import type { Localized } from "@repo/i18n";
import { useId, type CSSProperties, type KeyboardEvent } from "react";
import { useField, useSheetLocale } from "../state";
import type { Field, Shape } from "../types";
import { joinClasses, positionStyle } from "./controls-common";

/** Clave donde se guarda el segundo nivel (pericia) de un marcador triestado. Es dato de la app, no del PDF. */
export const skillKey = (key: string): string => `extra.expertise.${key}`;

/** Estado de un marcador triestado, para lectores de pantalla. */
const TRI_STATE_LABELS: Localized<readonly [string, string, string]> = {
  es: ["sin competencia", "competencia", "pericia"],
  en: ["not proficient", "proficiency", "expertise"],
  pt: ["sem proficiência", "proficiência", "especialização"],
};

export interface MarkerProps {
  field: Field;
  /** Nombre accesible. Por defecto `field.label`. */
  ariaLabel?: string;
  /** Forma del dibujo. Por defecto `field.shape`, o círculo. */
  shape?: Shape;
  /**
   * Cicla 0 → 1 → 2 → 0 (sin competencia, competencia, pericia). La casilla del PDF (`field.key`) queda en true
   * para 1 y 2; el 2 se guarda además en `extra.expertise.<key>` y se dibuja con un anillo extra.
   */
  triState?: boolean;
  /** Si es false no aplica `position(field.bbox)`. Por defecto true. */
  positioned?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Casilla real (`<input type="checkbox">`) dibujada como círculo o rombo del tamaño del bbox.
 * El input invisible se agranda a 16 px como mínimo para el clic sin mover el dibujo.
 */
export function Marker({
  field,
  ariaLabel,
  shape,
  triState = false,
  positioned = true,
  className,
  style,
}: MarkerProps) {
  const [value, setValue] = useField(field.key);
  const [extra, setExtra] = useField(skillKey(field.key));
  const stateId = useId();
  const locale = useSheetLocale();
  const checked = value === true;
  const state: 0 | 1 | 2 = !checked ? 0 : triState && extra === true ? 2 : 1;

  const toggle = () => {
    if (!triState) {
      setValue(!checked);
      return;
    }
    const next = ((state + 1) % 3) as 0 | 1 | 2;
    setValue(next > 0);
    setExtra(next === 2);
  };

  // Espacio se maneja acá (y se cancela el default) para que funcione igual en todos los entornos
  // y el navegador no dispare un segundo cambio al soltar la tecla.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  };
  const onKeyUp = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === " " || e.key === "Spacebar") e.preventDefault();
  };

  // Es un <label>: un clic en el área ampliada (::before) también alterna la casilla.
  return (
    <label
      className={joinClasses("sheet-marker", className)}
      data-shape={shape ?? field.shape ?? "circle"}
      data-state={state}
      style={{ ...positionStyle(field, positioned), ...style }}
    >
      <input
        type="checkbox"
        name={field.key}
        data-pdf-id={field.pdfId}
        aria-label={ariaLabel ?? field.label}
        aria-describedby={triState ? stateId : undefined}
        checked={checked}
        onChange={toggle}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        className="sheet-control sheet-marker__input"
      />
      <span className="sheet-marker__drawing" aria-hidden />
      {triState && (
        <span id={stateId} className="sheet-visually-hidden">
          {TRI_STATE_LABELS[locale][state]}
        </span>
      )}
    </label>
  );
}
