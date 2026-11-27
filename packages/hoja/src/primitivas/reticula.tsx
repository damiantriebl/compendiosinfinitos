/**
 * Retículas para áreas de texto grandes: puntos o rejilla fina. `<DefsHoja/>` va una vez dentro de cada `<svg>`
 * de página (los ids son fijos; si dos páginas los repiten, los patterns son idénticos y no hay conflicto visual).
 */
import { r2 } from "./svg-comun";

export const ID_PUNTOS = "hoja-reticula-puntos";
export const ID_REJILLA = "hoja-reticula-rejilla";

/** Paso por defecto de la retícula en pt. */
export const PASO_RETICULA = 6;

export interface DefsHojaProps {
  /** Paso de la retícula en pt. Por defecto 6. */
  paso?: number;
}

export function DefsHoja({ paso = PASO_RETICULA }: DefsHojaProps) {
  const p = r2(paso);
  const m = r2(paso / 2);
  return (
    <defs>
      <pattern id={ID_PUNTOS} width={p} height={p} patternUnits="userSpaceOnUse">
        <circle cx={m} cy={m} r={0.42} style={{ fill: "var(--hoja-reticula)" }} />
      </pattern>
      <pattern id={ID_REJILLA} width={p} height={p} patternUnits="userSpaceOnUse">
        <path
          d={`M${p},0 V${p} M0,${p} H${p}`}
          style={{ fill: "none", stroke: "var(--hoja-reticula)", strokeWidth: 0.35 }}
        />
      </pattern>
    </defs>
  );
}

export interface ReticulaProps {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Por defecto `puntos`. */
  tipo?: "puntos" | "rejilla";
}

/** Rellena un área con la retícula. Necesita `<DefsHoja/>` en el mismo documento. */
export function Reticula({ x, y, w, h, tipo = "puntos" }: ReticulaProps) {
  return (
    // El translate hace que la retícula arranque en la esquina del área (el pattern usa el espacio del elemento).
    <g aria-hidden className="hoja-reticula" transform={`translate(${r2(x)} ${r2(y)})`}>
      <rect width={r2(w)} height={r2(h)} fill={`url(#${tipo === "puntos" ? ID_PUNTOS : ID_REJILLA})`} />
    </g>
  );
}
