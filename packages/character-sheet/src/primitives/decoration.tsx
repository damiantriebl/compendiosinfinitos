/**
 * Primitivas de decoración SVG. Se dibujan dentro del `<svg viewBox="0 0 603.12 774">` de cada página,
 * con coordenadas en pt. Son puramente decorativas (`aria-hidden`) y no tienen estado: sirven en server components.
 * Los ornamentos son propios (rombos, husos, filetes); no reproducen arte de terceros.
 */
import type { Bbox } from "../types";
import {
  beveledPath,
  decorative,
  diamondPath,
  inkFill,
  lineFill,
  lineStroke,
  paperFill,
  r2,
  softStroke,
  spindlePath,
} from "./svg-common";

/* ------------------------------------------------------------------- Box */

export interface BoxProps {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Chaflán de las esquinas en pt. Por defecto 5. */
  bevel?: number;
  /** Dibuja un segundo marco fino hacia adentro. */
  double?: boolean;
  /** Distancia del marco interior en pt (con `double`). Por defecto 2,5. */
  inset?: number;
  /** Grosor del trazo exterior en pt (1–1,5). Por defecto 1,2. */
  strokeWidth?: number;
  /** Rellena con el color del papel (útil cuando la caja se apoya sobre otra pieza). */
  opaque?: boolean;
}

export function Box({
  x,
  y,
  w,
  h,
  bevel = 5,
  double = false,
  inset = 2.5,
  strokeWidth = 1.2,
  opaque = false,
}: BoxProps) {
  const s = inset;
  return (
    <g {...decorative} className="sheet-box">
      <path
        d={beveledPath(x, y, w, h, bevel)}
        style={{ ...lineStroke(strokeWidth), ...(opaque ? paperFill : null) }}
      />
      {double && (
        <path
          d={beveledPath(x + s, y + s, w - 2 * s, h - 2 * s, Math.max(1, bevel - s * 0.6))}
          style={softStroke(0.6)}
        />
      )}
    </g>
  );
}

/* --------------------------------------------------------------- Heading */

export interface HeadingProps {
  /** Borde superior de la caja que encabeza. */
  x: number;
  y: number;
  /** Ancho de la caja. El rótulo se centra en ella. */
  w: number;
  /** Rótulo. Un `\n` lo parte en dos líneas centradas. */
  text: string;
  /** Cuerpo del rótulo en pt (7–8). Por defecto 7,5. */
  size?: number;
  /** Distancia del borde superior a la línea base del rótulo. Por defecto 1,55 × tamaño. */
  baseline?: number;
  /** Dibuja el filete ornamental debajo del rótulo. Por defecto true. */
  rule?: boolean;
  /** Dibuja el remate (rombo) sobre el borde superior de la caja. Por defecto true. */
  finial?: boolean;
}

/** Ancho aproximado del rótulo (Montserrat Bold mayúsculas + tracking 0,12em) para ubicar los ornamentos. */
export const captionWidth = (text: string, size: number): number =>
  [...text].reduce((a, c) => a + (c === " " ? 0.4 : /[MW]/i.test(c) ? 1.06 : /[IJ.,:]/i.test(c) ? 0.46 : 0.84), 0) *
  size;

/** Ancho aproximado de un texto en minúscula sin tracking (Montserrat Medium), en pt. */
const lowercaseWidth = (text: string, size: number): number =>
  [...text].reduce(
    (a, c) =>
      a +
      (c === " "
        ? 0.27
        : /[.,:;'/()]/.test(c)
          ? 0.3
          : /[ijlftr]/.test(c)
            ? 0.33
            : /[mwMW]/.test(c)
              ? 0.9
              : /\p{Lu}|\d/u.test(c)
                ? 0.72
                : 0.58),
    0,
  ) * size;

/**
 * Ancho aproximado de un rótulo tal como lo dibuja `Caption` / `Heading`: en mayúsculas con tracking
 * (`captionWidth`) o, con `uppercase` en false, en minúscula sin tracking. Sirve para achicar textos que no entran
 * (las traducciones suelen ser más largas que el español).
 */
export const textWidth = (text: string, size: number, uppercase = true): number =>
  uppercase ? captionWidth(text.toUpperCase(), size) : lowercaseWidth(text, size);

/** Cuerpo que hace entrar `text` (cada línea, si tiene `\n`) en `maxWidth` sin pasar de `size`. */
export const fitSize = (text: string, size: number, maxWidth: number, uppercase = true): number => {
  const width = Math.max(...text.split("\n").map((l) => textWidth(l, size, uppercase)));
  return width > maxWidth ? Math.floor((size * maxWidth * 100) / width) / 100 : size;
};

/**
 * Rótulo de sección centrado arriba de una caja. Remate: rombo sobre el borde, rótulo flanqueado por rombitos,
 * y debajo un filete en huso que se abre desde un rombo central hacia dos puntas.
 * Si el rótulo no entra en la caja (p. ej. una traducción larga) se achica el cuerpo; línea base y filete no se mueven.
 */
export function Heading({
  x,
  y,
  w,
  text,
  size: requested = 7.5,
  baseline,
  rule = true,
  finial = true,
}: HeadingProps) {
  const cx = x + w / 2;
  const lines = text.split("\n");
  const margin = Math.min(10, w * 0.06);
  const maxWidth = w - 2 * margin;
  const size = fitSize(text, requested, maxWidth);
  const y0 = y + (baseline ?? requested * 1.55);
  const yb = y0 + (lines.length - 1) * requested * 1.22; // base de la última línea
  const half = Math.max(...lines.map((l) => textWidth(l, size))) / 2;
  const yr = yb + requested * 0.62; // filete
  const flank = cx + half + 5 < x + w - margin ? half + 5 : null;
  return (
    <g {...decorative} className="sheet-heading">
      {finial && (
        <>
          <path d={spindlePath(cx - 16, cx + 16, y, 2.2)} style={lineFill} />
          <path d={diamondPath(cx, y, 6, 6)} style={{ ...lineStroke(1), ...paperFill }} />
          <path d={diamondPath(cx, y, 2.2, 2.2)} style={lineFill} />
        </>
      )}
      <text
        x={r2(cx + size * 0.06)}
        y={r2(y0)}
        textAnchor="middle"
        data-max-width={r2(maxWidth)}
        style={{
          ...inkFill,
          fontSize: size,
          fontWeight: 700,
          letterSpacing: "0.12em",
          fontFamily: "inherit",
        }}
      >
        {lines.map((l, i) => (
          <tspan key={i} x={r2(cx + size * 0.06)} y={r2(y0 + i * requested * 1.22)}>
            {l.toUpperCase()}
          </tspan>
        ))}
      </text>
      {flank !== null && (
        <>
          <path d={diamondPath(cx - flank, y0 - size * 0.36, 2.4, 2.4)} style={lineFill} />
          <path d={diamondPath(cx + flank, y0 - size * 0.36, 2.4, 2.4)} style={lineFill} />
        </>
      )}
      {rule && (
        <>
          <path d={spindlePath(x + margin, cx - 3.5, yr, 1.3)} style={lineFill} />
          <path d={spindlePath(cx + 3.5, x + w - margin, yr, 1.3)} style={lineFill} />
          <path d={diamondPath(cx, yr, 4.2, 4.2)} style={lineStroke(0.8)} />
          <path d={diamondPath(cx, yr, 1.6, 1.6)} style={lineFill} />
        </>
      )}
    </g>
  );
}

/* --------------------------------------------------------- AbilityCircle */

export interface AbilityCircleProps {
  /** Centro del círculo del modificador. */
  cx: number;
  cy: number;
  /** Radio en pt. Por defecto 16. */
  r?: number;
  /** Caja chica de la puntuación [x, y, w, h]. Por defecto a la derecha del círculo. `null` la omite. */
  box?: Bbox | null;
}

/**
 * Círculo grande del modificador (doble anillo) con la caja chica de la puntuación a la derecha,
 * unida al círculo por una platina biselada.
 */
export function AbilityCircle({ cx, cy, r = 16, box }: AbilityCircleProps) {
  const [bx, by, bw, bh] = box === undefined ? [cx + r * 1.28, cy - r * 0.2, 18, 18] : (box ?? [0, 0, 0, 0]);
  const hasBox = box !== null;
  const pY = by + 2.5;
  const pH = bh - 5;
  return (
    <g {...decorative} className="sheet-ability-circle">
      {hasBox && (
        <path
          d={beveledPath(cx, pY, bx + bw / 2 - cx, pH, 2)}
          style={{ ...softStroke(0.7), ...paperFill }}
        />
      )}
      <circle cx={r2(cx)} cy={r2(cy)} r={r2(r + 2.4)} style={{ ...softStroke(0.7), ...paperFill }} />
      <circle cx={r2(cx)} cy={r2(cy)} r={r2(r)} style={{ ...lineStroke(1.4), ...paperFill }} />
      <path d={diamondPath(cx, cy - r - 2.4, 3, 3)} style={lineFill} />
      <path d={diamondPath(cx, cy + r + 2.4, 3, 3)} style={lineFill} />
      {hasBox && (
        <path d={beveledPath(bx, by, bw, bh, 2.5)} style={{ ...lineStroke(1.1), ...paperFill }} />
      )}
    </g>
  );
}

/* ------------------------------------------------------ ArmorClassShield */

export interface ArmorClassShieldProps {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Dibuja el marco interior. Por defecto true. */
  double?: boolean;
}

function shieldPath(x: number, y: number, w: number, h: number): string {
  const n = Math.min(w, h) * 0.12; // chaflán de los hombros
  const cx = x + w / 2;
  return [
    `M${r2(x + n)},${r2(y)}`,
    `Q${r2(cx)},${r2(y + n * 0.9)} ${r2(x + w - n)},${r2(y)}`,
    `L${r2(x + w)},${r2(y + n)}`,
    `V${r2(y + h * 0.52)}`,
    `C${r2(x + w)},${r2(y + h * 0.78)} ${r2(x + w * 0.7)},${r2(y + h * 0.9)} ${r2(cx)},${r2(y + h)}`,
    `C${r2(x + w * 0.3)},${r2(y + h * 0.9)} ${r2(x)},${r2(y + h * 0.78)} ${r2(x)},${r2(y + h * 0.52)}`,
    `V${r2(y + n)}`,
    "Z",
  ].join(" ");
}

/** Escudo de la clase de armadura: hombros biselados, borde superior apenas curvado y punta abajo. */
export function ArmorClassShield({ x, y, w, h, double = true }: ArmorClassShieldProps) {
  const s = 2.6;
  return (
    <g {...decorative} className="sheet-shield">
      <path d={shieldPath(x, y, w, h)} style={{ ...lineStroke(1.4), ...paperFill }} />
      {double && <path d={shieldPath(x + s, y + s, w - 2 * s, h - 2 * s * 1.35)} style={softStroke(0.7)} />}
    </g>
  );
}

/* ------------------------------------------------------------- Medallion */

export interface MedallionProps {
  /** Rectángulo que contiene el óvalo. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Altura relativa (0–1) de una cuerda divisoria, p. ej. 0,58 para separar NIVEL de PX. Sin valor no se dibuja. */
  divider?: number;
}

/** Óvalo con doble anillo (nivel / PX), con divisor opcional rematado por rombitos. */
export function Medallion({ x, y, w, h, divider }: MedallionProps) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const s = 2.4;
  let chord = null;
  if (divider !== undefined) {
    const yd = y + h * divider;
    const dy = (yd - cy) / (ry - s);
    const half = (rx - s) * Math.sqrt(Math.max(0, 1 - dy * dy)) - 1.5;
    chord = (
      <>
        <path d={`M${r2(cx - half)},${r2(yd)} H${r2(cx + half)}`} style={softStroke(0.7)} />
        <path d={diamondPath(cx, yd, 3.2, 3.2)} style={{ ...paperFill, ...lineStroke(0.7) }} />
      </>
    );
  }
  return (
    <g {...decorative} className="sheet-medallion">
      <ellipse cx={r2(cx)} cy={r2(cy)} rx={r2(rx)} ry={r2(ry)} style={{ ...lineStroke(1.4), ...paperFill }} />
      <ellipse cx={r2(cx)} cy={r2(cy)} rx={r2(rx - s)} ry={r2(ry - s)} style={softStroke(0.7)} />
      <path d={diamondPath(cx, y, 3.4, 3.4)} style={lineFill} />
      <path d={diamondPath(cx, y + h, 3.4, 3.4)} style={lineFill} />
      {chord}
    </g>
  );
}

/* ------------------------------------------------------------------ Band */

export interface BandProps {
  x: number;
  y: number;
  w: number;
  /** Alto total de la banda en pt. Por defecto 14. */
  h?: number;
  /** Ancho de la cartela central en pt. Por defecto 110. `0` la omite. */
  cartouche?: number;
}

/**
 * Banda divisoria a todo el ancho: doble filete con remates en rombo en las puntas y una cartela central
 * propia (hexágono alargado con una cadena de rombos). Ocupa el lugar del logo del original sin reproducirlo.
 */
export function Band({ x, y, w, h = 14, cartouche = 110 }: BandProps) {
  const cy = y + h / 2;
  const cx = x + w / 2;
  const mc = cartouche / 2;
  const left = cartouche > 0 ? cx - mc - 4 : cx;
  const right = cartouche > 0 ? cx + mc + 4 : cx;
  const gap = Math.min(2, h * 0.14);
  const hc = h * 0.86;
  return (
    <g {...decorative} className="sheet-band">
      {/* filetes dobles a cada lado */}
      {[-gap, gap].map((d) => (
        <g key={d}>
          <path d={`M${r2(x + 9)},${r2(cy + d)} H${r2(left)}`} style={lineStroke(d < 0 ? 1 : 0.6)} />
          <path d={`M${r2(right)},${r2(cy + d)} H${r2(x + w - 9)}`} style={lineStroke(d < 0 ? 1 : 0.6)} />
        </g>
      ))}
      {/* remates de las puntas */}
      {[x + 4.5, x + w - 4.5].map((px) => (
        <g key={px}>
          <path d={diamondPath(px, cy, 7, 7)} style={{ ...lineStroke(1), ...paperFill }} />
          <path d={diamondPath(px, cy, 2.6, 2.6)} style={lineFill} />
        </g>
      ))}
      {/* husos que acompañan la cartela */}
      {cartouche > 0 && (
        <>
          <path d={spindlePath(left - 60, left, cy, 2.6)} style={lineFill} />
          <path d={spindlePath(right, right + 60, cy, 2.6)} style={lineFill} />
          <path
            d={`M${r2(cx - mc)},${r2(cy)} L${r2(cx - mc + hc / 2)},${r2(cy - hc / 2)} H${r2(cx + mc - hc / 2)} L${r2(cx + mc)},${r2(cy)} L${r2(cx + mc - hc / 2)},${r2(cy + hc / 2)} H${r2(cx - mc + hc / 2)} Z`}
            style={{ ...lineStroke(1.2), ...paperFill }}
          />
          <path
            d={`M${r2(cx - mc + 3)},${r2(cy)} L${r2(cx - mc + 3 + (hc - 6) / 2)},${r2(cy - (hc - 6) / 2)} H${r2(cx + mc - 3 - (hc - 6) / 2)} L${r2(cx + mc - 3)},${r2(cy)} L${r2(cx + mc - 3 - (hc - 6) / 2)},${r2(cy + (hc - 6) / 2)} H${r2(cx - mc + 3 + (hc - 6) / 2)} Z`}
            style={softStroke(0.6)}
          />
          {/* cadena de rombos */}
          <path d={diamondPath(cx, cy, hc * 0.62, hc * 0.62)} style={{ ...lineStroke(1), ...paperFill }} />
          <path d={diamondPath(cx, cy, hc * 0.24, hc * 0.24)} style={lineFill} />
          {[-1, 1].map((side) => (
            <g key={side}>
              <path d={diamondPath(cx + side * hc * 0.62, cy, hc * 0.3, hc * 0.3)} style={lineFill} />
              <path
                d={spindlePath(
                  side < 0 ? cx - mc + hc * 0.75 : cx + hc * 0.85,
                  side < 0 ? cx - hc * 0.85 : cx + mc - hc * 0.75,
                  cy,
                  1.1,
                )}
                style={lineFill}
              />
            </g>
          ))}
        </>
      )}
    </g>
  );
}

/* --------------------------------------------------------------- Caption */

export interface CaptionProps {
  x: number;
  /** Línea base del texto. */
  y: number;
  text: string;
  /** Cuerpo en pt. Por defecto 5,5 (rótulos de campo). */
  size?: number;
  /** Por defecto 500 (Medium). */
  weight?: 400 | 500 | 600 | 700;
  /** Por defecto `start`. */
  anchor?: "start" | "middle" | "end";
  /** Por defecto true: MAYÚSCULAS con tracking 0,08em. Con false, minúscula sin tracking (ítems de habilidad). */
  uppercase?: boolean;
  /** Ancho disponible en pt. Si el texto no entra se achica el cuerpo (ver `fitSize`). */
  maxWidth?: number;
}

/** Rótulo de campo en SVG (Montserrat Medium MAYÚSCULAS 5,5 pt). Decorativo: el nombre accesible va en el control. */
export function Caption({
  x,
  y,
  text,
  size: requested = 5.5,
  weight = 500,
  anchor = "start",
  uppercase = true,
  maxWidth,
}: CaptionProps) {
  const size = maxWidth === undefined ? requested : fitSize(text, requested, maxWidth, uppercase);
  return (
    <text
      {...decorative}
      className="sheet-caption"
      x={r2(x)}
      y={r2(y)}
      textAnchor={anchor}
      data-max-width={maxWidth === undefined ? undefined : r2(maxWidth)}
      style={{
        ...inkFill,
        fontSize: size,
        fontWeight: weight,
        letterSpacing: uppercase ? "0.08em" : undefined,
        fontFamily: "inherit",
      }}
    >
      {uppercase ? text.toUpperCase() : text}
    </text>
  );
}
