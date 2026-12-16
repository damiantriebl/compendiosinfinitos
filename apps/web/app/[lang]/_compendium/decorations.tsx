import type { CSSProperties } from "react";

/** Capa de manchas (debajo de todo) o de grano (encima de todo). */
export function Texture({ layer }: { layer: "stains" | "grain" }) {
  const stains = layer === "stains";
  const size = stains ? 1200 : 320;
  const id = stains ? "ci-stain-tile" : "ci-grain-tile";
  return (
    <svg aria-hidden="true" className={`ci-layer ${stains ? "ci-layer--back" : "ci-layer--grain"}`}>
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <rect width={size} height={size} fill="var(--ink-medium)" fillOpacity={0.001} filter={`url(#${stains ? "ci-stain" : "ci-grain"})`} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} opacity={stains ? 0.55 : 1} />
    </svg>
  );
}

const WAVES: { d: string; dash?: string }[] = [
  { d: "M-20 96C70 70 150 44 236 80S392 108 480 58S648 34 730 76S892 112 990 52S1160 38 1240 80S1390 96 1460 66" },
  { d: "M-20 108C76 86 158 62 240 94S400 120 486 76S650 52 734 90S900 122 994 70S1160 56 1244 94S1392 108 1460 82", dash: "36 8 3 8" },
  { d: "M-20 128C100 98 190 90 284 118S436 130 544 88S704 78 806 116S964 130 1064 90S1244 82 1334 114S1424 120 1460 106" },
  { d: "M-20 142C104 114 196 108 288 132S444 144 548 106S708 96 808 130S968 144 1066 108S1246 100 1336 128S1426 134 1460 122", dash: "52 9" },
  { d: "M-20 158C60 142 164 112 264 150S464 172 604 132S784 110 904 152S1104 168 1204 130S1384 132 1460 152" },
  { d: "M-20 180C120 152 244 158 364 180S564 188 684 158S904 154 1024 182S1244 196 1344 166S1434 168 1460 178" },
  { d: "M-20 190C124 166 248 170 366 190S566 198 686 170S906 166 1026 192S1246 204 1346 178S1436 180 1460 188", dash: "28 7 2 7" },
  { d: "M-20 208C140 188 300 182 440 206S700 214 840 188S1080 184 1220 210S1400 210 1460 200" },
  { d: "M-20 228C200 210 380 214 560 228S900 232 1080 214S1340 220 1460 226" },
];

const RULE: { d: string; dash?: string }[] = [
  { d: "M0 6C34 2 66 10 104 6S170 1 208 6S280 11 318 6S376 2 400 5" },
  { d: "M0 10C40 7 74 13 112 10S182 6 222 10S292 14 330 10S384 7 400 9", dash: "36 8 3 8" },
];

/**
 * Filete fino ondulado para dividir secciones: dos de las líneas topográficas de `Waves`, a escala de divisor.
 * `vector-effect` mantiene el trazo en 1px aunque el SVG se estire a todo el ancho.
 */
export function WavyRule({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 16"
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--sepia)"
      strokeWidth={1}
      className={`block h-3.5 w-full shrink-0 opacity-70 ${className ?? ""}`}
    >
      {RULE.map(({ d, dash }) => (
        <path key={d} d={d} strokeDasharray={dash} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/**
 * Líneas topográficas a todo el ancho. En `vertical` corren de arriba abajo (el pliegue del bestiario): la matriz
 * intercambia x e y, así se reusan los mismos trazos sin duplicarlos.
 */
export function Waves({
  style,
  className,
  orientation = "horizontal",
}: {
  style?: CSSProperties;
  className?: string;
  orientation?: "horizontal" | "vertical";
}) {
  const vertical = orientation === "vertical";
  const paths = WAVES.map(({ d, dash }) => (
    <path key={d} d={d} strokeDasharray={dash} vectorEffect={vertical ? "non-scaling-stroke" : undefined} />
  ));
  return (
    <svg
      aria-hidden="true"
      viewBox={vertical ? "0 0 240 1440" : "0 0 1440 240"}
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--sepia)"
      strokeWidth={1}
      className={className ?? "ci-waves"}
      style={style}
    >
      {vertical ? <g transform="matrix(0 1 1 0 0 0)">{paths}</g> : paths}
    </svg>
  );
}

/** Variables del piso: con la misma combinación sale siempre el mismo dibujo. */
export interface GroundProps {
  /** Semilla del dibujo: cambiarla da otro piso con el mismo carácter. */
  seed?: number;
  /** Cantidad de líneas. */
  lines?: number;
  /** Cuánto suben y bajan las ondas, en unidades del viewBox (alto 240). */
  amplitude?: number;
  /** Distancia entre crestas, en unidades del viewBox (ancho 1440). */
  wavelength?: number;
  /** Perspectiva: >1 separa más las líneas de abajo (el piso se acerca); 1 las reparte parejo. */
  perspective?: number;
  /** Cuánto se aplanan las ondas hacia abajo: 0 todas iguales, 1 la última queda casi recta. */
  flatten?: number;
  /** Cada cuántas líneas va una punteada (0: ninguna). */
  dashEvery?: number;
  /** Patrones de punteado que se van alternando. */
  dashes?: string[];
  style?: CSSProperties;
  className?: string;
}

/** PRNG chico y determinista (mulberry32): el SVG sale igual en el servidor y en el cliente. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GROUND_W = 1440;
const GROUND_H = 240;

/** Curva suave que pasa por los puntos (Catmull-Rom pasada a Bézier cúbicas). */
function smoothPath(points: [number, number][]) {
  const f = (n: number) => Math.round(n * 10) / 10;
  let d = `M${f(points[0]![0])} ${f(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0]!)} ${f(c1[1]!)} ${f(c2[0]!)} ${f(c2[1]!)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/**
 * Piso topográfico generado: líneas onduladas apiladas, como las de `Waves`, pero armadas a partir de unas pocas
 * variables. Sirve de suelo para las láminas (la figura apoya los pies encima). Cada línea hereda las ondas de la
 * anterior con un poco de ruido, así se leen como un mismo terreno y no como garabatos sueltos.
 */
export function Ground({
  seed = 1,
  lines = 9,
  amplitude = 22,
  wavelength = 260,
  perspective = 1.25,
  flatten = 0.6,
  dashEvery = 3,
  dashes = ["36 8 3 8", "52 9", "28 7 2 7"],
  style,
  className,
}: GroundProps) {
  const rand = random(seed);
  const steps = Math.ceil((GROUND_W + 80) / (wavelength / 2)) + 1;
  // Fase base de cada cresta, compartida por todas las líneas.
  const base = Array.from({ length: steps }, () => rand() * 2 - 1);
  // Posiciones verticales con perspectiva: las de abajo quedan más separadas.
  const weights = Array.from({ length: lines }, (_, i) => Math.pow(perspective, i));
  const total = weights.reduce((a, b) => a + b, 0);
  const top = amplitude + 8;
  const usable = GROUND_H - top - 6;
  let acc = 0;
  const paths = weights.map((w, i) => {
    const y = top + (acc / total) * usable;
    acc += w;
    const amp = amplitude * (1 - (flatten * i) / Math.max(1, lines - 1));
    const points: [number, number][] = base.map((b, k) => {
      const x = -40 + (k * wavelength) / 2;
      const sign = k % 2 === 0 ? -1 : 1;
      const jitter = (rand() * 2 - 1) * 0.35;
      return [x + (rand() * 2 - 1) * wavelength * 0.08, y + sign * amp * (0.55 + 0.45 * Math.abs(b) + jitter)];
    });
    const dashed = dashEvery > 0 && i % dashEvery === dashEvery - 1;
    return { d: smoothPath(points), dash: dashed ? dashes[Math.floor(i / dashEvery) % dashes.length] : undefined };
  });
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${GROUND_W} ${GROUND_H}`}
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--sepia)"
      strokeWidth={1}
      className={className ?? "ci-waves"}
      style={style}
    >
      {paths.map(({ d, dash }) => (
        <path key={d} d={d} strokeDasharray={dash} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
