/**
 * Primitivas de decoración SVG. Se dibujan dentro del `<svg viewBox="0 0 603.12 774">` de cada página,
 * con coordenadas en pt. Son puramente decorativas (`aria-hidden`) y no tienen estado: sirven en server components.
 * Los ornamentos son propios (rombos, husos, filetes); no reproducen arte de terceros.
 */
import type { Bbox } from "../tipos";
import {
  decorativo,
  r2,
  rellenoLinea,
  rellenoPapel,
  rellenoTinta,
  rutaBiselada,
  rutaHuso,
  rutaRombo,
  trazoLinea,
  trazoSuave,
} from "./svg-comun";

/* ------------------------------------------------------------------ Caja */

export interface CajaProps {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Chaflán de las esquinas en pt. Por defecto 5. */
  bisel?: number;
  /** Dibuja un segundo marco fino hacia adentro. */
  doble?: boolean;
  /** Distancia del marco interior en pt (con `doble`). Por defecto 2,5. */
  separacion?: number;
  /** Grosor del trazo exterior en pt (1–1,5). Por defecto 1,2. */
  grosor?: number;
  /** Rellena con el color del papel (útil cuando la caja se apoya sobre otra pieza). */
  opaca?: boolean;
}

export function Caja({
  x,
  y,
  w,
  h,
  bisel = 5,
  doble = false,
  separacion = 2.5,
  grosor = 1.2,
  opaca = false,
}: CajaProps) {
  const s = separacion;
  return (
    <g {...decorativo} className="hoja-caja">
      <path
        d={rutaBiselada(x, y, w, h, bisel)}
        style={{ ...trazoLinea(grosor), ...(opaca ? rellenoPapel : null) }}
      />
      {doble && (
        <path
          d={rutaBiselada(x + s, y + s, w - 2 * s, h - 2 * s, Math.max(1, bisel - s * 0.6))}
          style={trazoSuave(0.6)}
        />
      )}
    </g>
  );
}

/* ------------------------------------------------------------ Encabezado */

export interface EncabezadoProps {
  /** Borde superior de la caja que encabeza. */
  x: number;
  y: number;
  /** Ancho de la caja. El rótulo se centra en ella. */
  w: number;
  /** Rótulo. Un `\n` lo parte en dos líneas centradas. */
  texto: string;
  /** Cuerpo del rótulo en pt (7–8). Por defecto 7,5. */
  tamano?: number;
  /** Distancia del borde superior a la línea base del rótulo. Por defecto 1,55 × tamaño. */
  base?: number;
  /** Dibuja el filete ornamental debajo del rótulo. Por defecto true. */
  filete?: boolean;
  /** Dibuja el remate (rombo) sobre el borde superior de la caja. Por defecto true. */
  remate?: boolean;
}

/** Ancho aproximado del rótulo (Montserrat Bold mayúsculas + tracking 0,12em) para ubicar los ornamentos. */
export const anchoRotulo = (texto: string, tamano: number): number =>
  [...texto].reduce((a, c) => a + (c === " " ? 0.4 : /[MW]/i.test(c) ? 1.06 : /[IJ.,:]/i.test(c) ? 0.46 : 0.84), 0) *
  tamano;

/**
 * Rótulo de sección centrado arriba de una caja. Remate: rombo sobre el borde, rótulo flanqueado por rombitos,
 * y debajo un filete en huso que se abre desde un rombo central hacia dos puntas.
 */
export function Encabezado({
  x,
  y,
  w,
  texto,
  tamano = 7.5,
  base,
  filete = true,
  remate = true,
}: EncabezadoProps) {
  const cx = x + w / 2;
  const lineas = texto.split("\n");
  const y0 = y + (base ?? tamano * 1.55);
  const yb = y0 + (lineas.length - 1) * tamano * 1.22; // base de la última línea
  const mitad = Math.max(...lineas.map((l) => anchoRotulo(l, tamano))) / 2;
  const yf = yb + tamano * 0.62; // filete
  const margen = Math.min(10, w * 0.06);
  const flanco = cx + mitad + 5 < x + w - margen ? mitad + 5 : null;
  return (
    <g {...decorativo} className="hoja-encabezado">
      {remate && (
        <>
          <path d={rutaHuso(cx - 16, cx + 16, y, 2.2)} style={rellenoLinea} />
          <path d={rutaRombo(cx, y, 6, 6)} style={{ ...trazoLinea(1), ...rellenoPapel }} />
          <path d={rutaRombo(cx, y, 2.2, 2.2)} style={rellenoLinea} />
        </>
      )}
      <text
        x={r2(cx + tamano * 0.06)}
        y={r2(y0)}
        textAnchor="middle"
        style={{
          ...rellenoTinta,
          fontSize: tamano,
          fontWeight: 700,
          letterSpacing: "0.12em",
          fontFamily: "inherit",
        }}
      >
        {lineas.map((l, i) => (
          <tspan key={i} x={r2(cx + tamano * 0.06)} y={r2(y0 + i * tamano * 1.22)}>
            {l.toUpperCase()}
          </tspan>
        ))}
      </text>
      {flanco !== null && (
        <>
          <path d={rutaRombo(cx - flanco, y0 - tamano * 0.36, 2.4, 2.4)} style={rellenoLinea} />
          <path d={rutaRombo(cx + flanco, y0 - tamano * 0.36, 2.4, 2.4)} style={rellenoLinea} />
        </>
      )}
      {filete && (
        <>
          <path d={rutaHuso(x + margen, cx - 3.5, yf, 1.3)} style={rellenoLinea} />
          <path d={rutaHuso(cx + 3.5, x + w - margen, yf, 1.3)} style={rellenoLinea} />
          <path d={rutaRombo(cx, yf, 4.2, 4.2)} style={trazoLinea(0.8)} />
          <path d={rutaRombo(cx, yf, 1.6, 1.6)} style={rellenoLinea} />
        </>
      )}
    </g>
  );
}

/* ------------------------------------------------------- CirculoAtributo */

export interface CirculoAtributoProps {
  /** Centro del círculo del modificador. */
  cx: number;
  cy: number;
  /** Radio en pt. Por defecto 16. */
  r?: number;
  /** Caja chica de la puntuación [x, y, w, h]. Por defecto a la derecha del círculo. `null` la omite. */
  caja?: Bbox | null;
}

/**
 * Círculo grande del modificador (doble anillo) con la caja chica de la puntuación a la derecha,
 * unida al círculo por una platina biselada.
 */
export function CirculoAtributo({ cx, cy, r = 16, caja }: CirculoAtributoProps) {
  const [bx, by, bw, bh] = caja === undefined ? [cx + r * 1.28, cy - r * 0.2, 18, 18] : (caja ?? [0, 0, 0, 0]);
  const conCaja = caja !== null;
  const pY = by + 2.5;
  const pH = bh - 5;
  return (
    <g {...decorativo} className="hoja-circulo-atributo">
      {conCaja && (
        <path
          d={rutaBiselada(cx, pY, bx + bw / 2 - cx, pH, 2)}
          style={{ ...trazoSuave(0.7), ...rellenoPapel }}
        />
      )}
      <circle cx={r2(cx)} cy={r2(cy)} r={r2(r + 2.4)} style={{ ...trazoSuave(0.7), ...rellenoPapel }} />
      <circle cx={r2(cx)} cy={r2(cy)} r={r2(r)} style={{ ...trazoLinea(1.4), ...rellenoPapel }} />
      <path d={rutaRombo(cx, cy - r - 2.4, 3, 3)} style={rellenoLinea} />
      <path d={rutaRombo(cx, cy + r + 2.4, 3, 3)} style={rellenoLinea} />
      {conCaja && (
        <path d={rutaBiselada(bx, by, bw, bh, 2.5)} style={{ ...trazoLinea(1.1), ...rellenoPapel }} />
      )}
    </g>
  );
}

/* --------------------------------------------------------------- EscudoCA */

export interface EscudoCAProps {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Dibuja el marco interior. Por defecto true. */
  doble?: boolean;
}

function rutaEscudo(x: number, y: number, w: number, h: number): string {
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
export function EscudoCA({ x, y, w, h, doble = true }: EscudoCAProps) {
  const s = 2.6;
  return (
    <g {...decorativo} className="hoja-escudo">
      <path d={rutaEscudo(x, y, w, h)} style={{ ...trazoLinea(1.4), ...rellenoPapel }} />
      {doble && <path d={rutaEscudo(x + s, y + s, w - 2 * s, h - 2 * s * 1.35)} style={trazoSuave(0.7)} />}
    </g>
  );
}

/* --------------------------------------------------------------- Medallon */

export interface MedallonProps {
  /** Rectángulo que contiene el óvalo. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Altura relativa (0–1) de una cuerda divisoria, p. ej. 0,58 para separar NIVEL de PX. Sin valor no se dibuja. */
  divisor?: number;
}

/** Óvalo con doble anillo (nivel / PX), con divisor opcional rematado por rombitos. */
export function Medallon({ x, y, w, h, divisor }: MedallonProps) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const s = 2.4;
  let cuerda = null;
  if (divisor !== undefined) {
    const yd = y + h * divisor;
    const dy = (yd - cy) / (ry - s);
    const media = (rx - s) * Math.sqrt(Math.max(0, 1 - dy * dy)) - 1.5;
    cuerda = (
      <>
        <path d={`M${r2(cx - media)},${r2(yd)} H${r2(cx + media)}`} style={trazoSuave(0.7)} />
        <path d={rutaRombo(cx, yd, 3.2, 3.2)} style={{ ...rellenoPapel, ...trazoLinea(0.7) }} />
      </>
    );
  }
  return (
    <g {...decorativo} className="hoja-medallon">
      <ellipse cx={r2(cx)} cy={r2(cy)} rx={r2(rx)} ry={r2(ry)} style={{ ...trazoLinea(1.4), ...rellenoPapel }} />
      <ellipse cx={r2(cx)} cy={r2(cy)} rx={r2(rx - s)} ry={r2(ry - s)} style={trazoSuave(0.7)} />
      <path d={rutaRombo(cx, y, 3.4, 3.4)} style={rellenoLinea} />
      <path d={rutaRombo(cx, y + h, 3.4, 3.4)} style={rellenoLinea} />
      {cuerda}
    </g>
  );
}

/* ------------------------------------------------------------------ Banda */

export interface BandaProps {
  x: number;
  y: number;
  w: number;
  /** Alto total de la banda en pt. Por defecto 14. */
  h?: number;
  /** Ancho de la cartela central en pt. Por defecto 110. `0` la omite. */
  cartela?: number;
}

/**
 * Banda divisoria a todo el ancho: doble filete con remates en rombo en las puntas y una cartela central
 * propia (hexágono alargado con una cadena de rombos). Ocupa el lugar del logo del original sin reproducirlo.
 */
export function Banda({ x, y, w, h = 14, cartela = 110 }: BandaProps) {
  const cy = y + h / 2;
  const cx = x + w / 2;
  const mc = cartela / 2;
  const izq = cartela > 0 ? cx - mc - 4 : cx;
  const der = cartela > 0 ? cx + mc + 4 : cx;
  const sep = Math.min(2, h * 0.14);
  const hc = h * 0.86;
  return (
    <g {...decorativo} className="hoja-banda">
      {/* filetes dobles a cada lado */}
      {[-sep, sep].map((d) => (
        <g key={d}>
          <path d={`M${r2(x + 9)},${r2(cy + d)} H${r2(izq)}`} style={trazoLinea(d < 0 ? 1 : 0.6)} />
          <path d={`M${r2(der)},${r2(cy + d)} H${r2(x + w - 9)}`} style={trazoLinea(d < 0 ? 1 : 0.6)} />
        </g>
      ))}
      {/* remates de las puntas */}
      {[x + 4.5, x + w - 4.5].map((px) => (
        <g key={px}>
          <path d={rutaRombo(px, cy, 7, 7)} style={{ ...trazoLinea(1), ...rellenoPapel }} />
          <path d={rutaRombo(px, cy, 2.6, 2.6)} style={rellenoLinea} />
        </g>
      ))}
      {/* husos que acompañan la cartela */}
      {cartela > 0 && (
        <>
          <path d={rutaHuso(izq - 60, izq, cy, 2.6)} style={rellenoLinea} />
          <path d={rutaHuso(der, der + 60, cy, 2.6)} style={rellenoLinea} />
          <path
            d={`M${r2(cx - mc)},${r2(cy)} L${r2(cx - mc + hc / 2)},${r2(cy - hc / 2)} H${r2(cx + mc - hc / 2)} L${r2(cx + mc)},${r2(cy)} L${r2(cx + mc - hc / 2)},${r2(cy + hc / 2)} H${r2(cx - mc + hc / 2)} Z`}
            style={{ ...trazoLinea(1.2), ...rellenoPapel }}
          />
          <path
            d={`M${r2(cx - mc + 3)},${r2(cy)} L${r2(cx - mc + 3 + (hc - 6) / 2)},${r2(cy - (hc - 6) / 2)} H${r2(cx + mc - 3 - (hc - 6) / 2)} L${r2(cx + mc - 3)},${r2(cy)} L${r2(cx + mc - 3 - (hc - 6) / 2)},${r2(cy + (hc - 6) / 2)} H${r2(cx - mc + 3 + (hc - 6) / 2)} Z`}
            style={trazoSuave(0.6)}
          />
          {/* cadena de rombos */}
          <path d={rutaRombo(cx, cy, hc * 0.62, hc * 0.62)} style={{ ...trazoLinea(1), ...rellenoPapel }} />
          <path d={rutaRombo(cx, cy, hc * 0.24, hc * 0.24)} style={rellenoLinea} />
          {[-1, 1].map((lado) => (
            <g key={lado}>
              <path d={rutaRombo(cx + lado * hc * 0.62, cy, hc * 0.3, hc * 0.3)} style={rellenoLinea} />
              <path
                d={rutaHuso(
                  lado < 0 ? cx - mc + hc * 0.75 : cx + hc * 0.85,
                  lado < 0 ? cx - hc * 0.85 : cx + mc - hc * 0.75,
                  cy,
                  1.1,
                )}
                style={rellenoLinea}
              />
            </g>
          ))}
        </>
      )}
    </g>
  );
}

/* ----------------------------------------------------------------- Rotulo */

export interface RotuloProps {
  x: number;
  /** Línea base del texto. */
  y: number;
  texto: string;
  /** Cuerpo en pt. Por defecto 5,5 (rótulos de campo). */
  tamano?: number;
  /** Por defecto 500 (Medium). */
  peso?: 400 | 500 | 600 | 700;
  /** Por defecto `inicio`. */
  anclar?: "inicio" | "medio" | "fin";
  /** Por defecto true: MAYÚSCULAS con tracking 0,08em. Con false, minúscula sin tracking (ítems de habilidad). */
  mayusculas?: boolean;
}

const ANCLA = { inicio: "start", medio: "middle", fin: "end" } as const;

/** Rótulo de campo en SVG (Montserrat Medium MAYÚSCULAS 5,5 pt). Decorativo: el nombre accesible va en el control. */
export function Rotulo({ x, y, texto, tamano = 5.5, peso = 500, anclar = "inicio", mayusculas = true }: RotuloProps) {
  return (
    <text
      {...decorativo}
      className="hoja-rotulo"
      x={r2(x)}
      y={r2(y)}
      textAnchor={ANCLA[anclar]}
      style={{
        ...rellenoTinta,
        fontSize: tamano,
        fontWeight: peso,
        letterSpacing: mayusculas ? "0.08em" : undefined,
        fontFamily: "inherit",
      }}
    >
      {mayusculas ? texto.toUpperCase() : texto}
    </text>
  );
}
