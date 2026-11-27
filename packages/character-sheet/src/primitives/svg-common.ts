/** Utilidades compartidas por las primitivas SVG. Todas las coordenadas están en pt de la página. */
import type { CSSProperties } from "react";

/** Redondea a 2 decimales para que los `d` queden legibles y estables entre server y cliente. */
export const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Trazo principal: gris medio, 1,2 pt. Los colores van en `style` porque los atributos SVG no aceptan `var()`. */
export const lineStroke = (width = 1.2): CSSProperties => ({
  fill: "none",
  stroke: "var(--sheet-line)",
  strokeWidth: width,
  strokeLinejoin: "miter",
});

/** Trazo secundario (marcos interiores, filetes). */
export const softStroke = (width = 0.6): CSSProperties => ({
  fill: "none",
  stroke: "var(--sheet-line-soft)",
  strokeWidth: width,
});

export const paperFill: CSSProperties = { fill: "var(--sheet-paper)" };
export const lineFill: CSSProperties = { fill: "var(--sheet-line)" };
export const inkFill: CSSProperties = { fill: "var(--sheet-ink)" };

/** Contorno de rectángulo con las cuatro esquinas biseladas (chaflán `b`). */
export function beveledPath(x: number, y: number, w: number, h: number, b: number): string {
  const c = Math.max(0, Math.min(b, w / 2, h / 2));
  return [
    `M${r2(x + c)},${r2(y)}`,
    `H${r2(x + w - c)}`,
    `L${r2(x + w)},${r2(y + c)}`,
    `V${r2(y + h - c)}`,
    `L${r2(x + w - c)},${r2(y + h)}`,
    `H${r2(x + c)}`,
    `L${r2(x)},${r2(y + h - c)}`,
    `V${r2(y + c)}`,
    "Z",
  ].join(" ");
}

/** Rombo centrado en (cx, cy) de ancho `w` y alto `h`. */
export function diamondPath(cx: number, cy: number, w: number, h = w): string {
  return `M${r2(cx)},${r2(cy - h / 2)} L${r2(cx + w / 2)},${r2(cy)} L${r2(cx)},${r2(cy + h / 2)} L${r2(cx - w / 2)},${r2(cy)} Z`;
}

/** Huso: rombo muy alargado que se afina hacia las puntas (filete ornamental). */
export function spindlePath(x1: number, x2: number, cy: number, thickness: number): string {
  const cx = (x1 + x2) / 2;
  return `M${r2(x1)},${r2(cy)} L${r2(cx)},${r2(cy - thickness / 2)} L${r2(x2)},${r2(cy)} L${r2(cx)},${r2(cy + thickness / 2)} Z`;
}

/** Atributos comunes de una pieza decorativa: invisible para lectores de pantalla. */
export const decorative = { "aria-hidden": true } as const;
