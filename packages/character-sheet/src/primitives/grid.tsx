/**
 * Retículas para áreas de texto grandes: puntos o rejilla fina. `<SheetDefs/>` va una vez dentro de cada `<svg>`
 * de página (los ids son fijos; si dos páginas los repiten, los patterns son idénticos y no hay conflicto visual).
 */
import { r2 } from "./svg-common";

export const DOTS_ID = "sheet-grid-dots";
export const GRID_ID = "sheet-grid-lines";

/** Paso por defecto de la retícula en pt. */
export const GRID_STEP = 6;

export interface SheetDefsProps {
  /** Paso de la retícula en pt. Por defecto 6. */
  step?: number;
}

export function SheetDefs({ step = GRID_STEP }: SheetDefsProps) {
  const p = r2(step);
  const m = r2(step / 2);
  return (
    <defs>
      <pattern id={DOTS_ID} width={p} height={p} patternUnits="userSpaceOnUse">
        <circle cx={m} cy={m} r={0.42} style={{ fill: "var(--sheet-grid)" }} />
      </pattern>
      <pattern id={GRID_ID} width={p} height={p} patternUnits="userSpaceOnUse">
        <path
          d={`M${p},0 V${p} M0,${p} H${p}`}
          style={{ fill: "none", stroke: "var(--sheet-grid)", strokeWidth: 0.35 }}
        />
      </pattern>
    </defs>
  );
}

export interface GridProps {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Por defecto `dots` (puntos); `lines` es la rejilla fina. */
  pattern?: "dots" | "lines";
}

/** Rellena un área con la retícula. Necesita `<SheetDefs/>` en el mismo documento. */
export function Grid({ x, y, w, h, pattern = "dots" }: GridProps) {
  return (
    // El translate hace que la retícula arranque en la esquina del área (el pattern usa el espacio del elemento).
    <g aria-hidden className="sheet-grid" transform={`translate(${r2(x)} ${r2(y)})`}>
      <rect width={r2(w)} height={r2(h)} fill={`url(#${pattern === "dots" ? DOTS_ID : GRID_ID})`} />
    </g>
  );
}
