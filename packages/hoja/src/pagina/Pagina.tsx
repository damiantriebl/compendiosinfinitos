import type { ReactNode } from "react";
import { PAGINA_ALTO, PAGINA_ANCHO } from "../medidas";

/**
 * Una página de la hoja (603.12 × 774 pt). Dos capas:
 *  1. un SVG absoluto a página completa para la decoración (marcos, rótulos, ornamentos),
 *     con viewBox en pt, así la decoración usa las mismas coordenadas que el mapa;
 *  2. encima, la capa de controles (`children`, normalmente una <CapaControles>).
 */
export function Pagina({
  numero,
  decoracion,
  children,
}: {
  numero: 1 | 2;
  decoracion?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="hoja-pagina" aria-label={`Hoja de personaje, página ${numero}`} data-pagina={numero}>
      <svg
        className="hoja-decoracion"
        viewBox={`0 0 ${PAGINA_ANCHO} ${PAGINA_ALTO}`}
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        {decoracion}
      </svg>
      <div className="hoja-capa-controles" style={{ position: "absolute", inset: 0 }}>
        {children}
      </div>
    </section>
  );
}
