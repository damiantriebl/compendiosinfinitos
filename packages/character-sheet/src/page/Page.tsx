import { DEFAULT_LOCALE, type Locale, type Localized } from "@repo/i18n";
import type { ReactNode } from "react";
import { PAGE_HEIGHT, PAGE_WIDTH } from "../measurements";

/** Nombre accesible de la página. */
const PAGE_LABEL: Localized = {
  es: "Hoja de personaje, página",
  en: "Character sheet, page",
  pt: "Ficha de personagem, página",
};

/**
 * Una página de la hoja (603.12 × 774 pt). Dos capas:
 *  1. un SVG absoluto a página completa para la decoración (marcos, rótulos, ornamentos),
 *     con viewBox en pt, así la decoración usa las mismas coordenadas que el mapa;
 *  2. encima, la capa de controles (`children`, normalmente una <ControlLayer>).
 */
export function Page({
  number,
  locale = DEFAULT_LOCALE,
  decoration,
  children,
}: {
  number: 1 | 2 | 3;
  /** Idioma del nombre accesible de la página. Por defecto `es`. */
  locale?: Locale;
  decoration?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="sheet-page" aria-label={`${PAGE_LABEL[locale]} ${number}`} data-page={number}>
      <svg
        className="sheet-decoration"
        viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`}
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        {decoration}
      </svg>
      <div className="sheet-control-layer" style={{ position: "absolute", inset: 0 }}>
        {children}
      </div>
    </section>
  );
}
