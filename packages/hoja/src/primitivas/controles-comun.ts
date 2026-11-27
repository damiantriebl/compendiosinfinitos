import type { CSSProperties } from "react";
import { posicion, pt } from "../medidas";
import type { Campo, ValorCampo } from "../tipos";

export type Alinear = "izquierda" | "centro" | "derecha";

export const alinearCss: Record<Alinear, CSSProperties["textAlign"]> = {
  izquierda: "left",
  centro: "center",
  derecha: "right",
};

/** Tamaño de letra en pt escalado con la página, nunca por debajo de 11 px (legible en pantalla). */
export const tamanoLetra = (n: number): string => `max(11px, ${pt(n)})`;

/** Posición absoluta del bbox, o nada si el control lo ubica otro contenedor. */
export const estiloPosicion = (campo: Campo, posicionar: boolean): CSSProperties =>
  posicionar ? posicion(campo.bbox) : {};

export const comoTexto = (v: ValorCampo | undefined): string => (typeof v === "string" ? v : "");

export const unirClases = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(" ");
