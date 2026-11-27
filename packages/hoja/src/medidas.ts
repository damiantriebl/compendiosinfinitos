/** Página del PDF en pt. */
export const PAGINA_ANCHO = 603.12;
export const PAGINA_ALTO = 774;

/**
 * Convierte pt de la página a una longitud CSS que escala con el ancho de `.hoja-pagina`
 * (que es `container-type: inline-size`). 1 pt = 100cqw / 603.12.
 */
export const pt = (n: number): string => `calc(${n} * var(--hoja-pt))`;

/** Estilo de posición absoluta para un bbox en pt. */
export const posicion = ([x, y, w, h]: readonly [number, number, number, number]) => ({
  position: "absolute" as const,
  left: pt(x),
  top: pt(y),
  width: pt(w),
  height: pt(h),
});
