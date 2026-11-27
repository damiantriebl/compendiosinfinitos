import type { CSSProperties } from "react";
import { position, pt } from "../measurements";
import type { Field, FieldValue } from "../types";

export type Align = "left" | "center" | "right";

export const alignCss: Record<Align, CSSProperties["textAlign"]> = {
  left: "left",
  center: "center",
  right: "right",
};

/** Tamaño de letra en pt escalado con la página, nunca por debajo de 11 px (legible en pantalla). */
export const fontSize = (n: number): string => `max(11px, ${pt(n)})`;

/** Posición absoluta del bbox, o nada si el control lo ubica otro contenedor. */
export const positionStyle = (field: Field, positioned: boolean): CSSProperties =>
  positioned ? position(field.bbox) : {};

export const asText = (v: FieldValue | undefined): string => (typeof v === "string" ? v : "");

export const joinClasses = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(" ");
