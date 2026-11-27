"use client";

import type { CSSProperties, ReactNode } from "react";
import { HojaProvider } from "../estado";
import type { HojaValores } from "../tipos";
import { CapaControles, type RenderCampo } from "./CapaControles";
import { Pagina } from "./Pagina";

/** La hoja completa: estado + las dos páginas, una debajo de la otra. */
export function HojaPersonaje({
  inicial,
  decoracion,
  render,
  style,
}: {
  inicial?: HojaValores;
  /** Decoración SVG por página (la agregan las secciones). */
  decoracion?: { 1?: ReactNode; 2?: ReactNode };
  render?: RenderCampo;
  /** Estilo del contenedor `.hoja` (p. ej. la separación entre páginas). */
  style?: CSSProperties;
}) {
  return (
    <div className="hoja" style={style}>
      <HojaProvider inicial={inicial}>
        <Pagina numero={1} decoracion={decoracion?.[1]}>
          <CapaControles pagina={1} render={render} />
        </Pagina>
        <Pagina numero={2} decoracion={decoracion?.[2]}>
          <CapaControles pagina={2} render={render} />
        </Pagina>
      </HojaProvider>
    </div>
  );
}
