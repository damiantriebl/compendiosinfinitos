/** Página del PDF en pt. */
export const PAGE_WIDTH = 603.12;
export const PAGE_HEIGHT = 774;

/**
 * Convierte pt de la página a una longitud CSS que escala con el ancho de `.sheet-page`
 * (que es `container-type: inline-size`). 1 pt = 100cqw / 603.12.
 */
export const pt = (n: number): string => `calc(${n} * var(--sheet-pt))`;

/** Estilo de posición absoluta para un bbox en pt. */
export const position = ([x, y, w, h]: readonly [number, number, number, number]) => ({
  position: "absolute" as const,
  left: pt(x),
  top: pt(y),
  width: pt(w),
  height: pt(h),
});
