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

/** Líneas topográficas a todo el ancho. */
export function Waves({ style, className }: { style?: CSSProperties; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 240"
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--sepia)"
      strokeWidth={1}
      className={className ?? "ci-waves"}
      style={style}
    >
      {WAVES.map(({ d, dash }) => (
        <path key={d} d={d} strokeDasharray={dash} />
      ))}
    </svg>
  );
}
