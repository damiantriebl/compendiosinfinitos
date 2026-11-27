/**
 * Cabecera de la página 1 (T5): identidad, nivel/PX, clase de armadura, puntos de golpe, dados de golpe,
 * tiradas de salvación contra muerte y la banda divisoria.
 *
 * - `HeaderDecoration`: fragmento SVG en pt para el `<svg>` de la página 1 (sin `SheetDefs`).
 * - `renderHeader`: render por campo para `ControlLayer`; `undefined` fuera de estas secciones.
 *
 * Toda la geometría sale de los bbox del mapa (ver `FIELDS_BY_KEY`) medidos contra `ov-1.png`.
 * Sin directiva "use client": la decoración sirve en server components; los controles se usan dentro
 * de `ControlLayer`, que ya es cliente.
 */
import type { ReactNode } from "react";
import { useField } from "../../state";
import { position } from "../../measurements";
import { accessibleName } from "../../page/ControlLayer";
import { ArmorClassShield, Band, Box, Caption, Heading, Medallion } from "../../primitives/decoration";
import { TextField } from "../../primitives/text-field";
import { Marker } from "../../primitives/marker";
import {
  decorative,
  diamondPath,
  lineFill,
  lineStroke,
  paperFill,
  r2,
  softStroke,
} from "../../primitives/svg-common";
import type { Bbox, Field } from "../../types";

/** Secciones del mapa que dibuja y controla la cabecera. */
export const HEADER_SECTIONS = ["identity", "defense", "hit_points", "hit_dice", "death_saves"] as const;

/** Clave (dato de la app, sin campo en el PDF) del rombo «Escudo» bajo la clase de armadura. */
export const SHIELD_KEY = "extra.shield";

/* ------------------------------------------------------------- geometría */

/** Marco general de la cabecera (pt). */
const TOP = 10;
const BOTTOM = 85;

/** Bloque de identidad: de la orilla izquierda hasta meterse bajo el medallón. */
const IDENTITY = { x: 12, w: 246 } as const;
/** Medallón de nivel / PX. */
const MEDALLION = { x: 249, y: 11.5, w: 56, h: 73 } as const;
/** Escudo de clase de armadura. */
const SHIELD = { x: 312, y: TOP, w: 56, h: 77 } as const;
/** Caja de puntos de golpe + dados de golpe + muerte, con sus dos divisiones. */
const VITALS = { x: 373, w: 221, div1: 487, div2: 537 } as const;
/** Rombo del escudo (dibujo y control extra). */
const SHIELD_DIAMOND: Bbox = [336, 72, 8, 8];

/** Líneas de escritura del bloque de identidad: [x1, x2, y] y su rótulo debajo. */
const IDENTITY_LINES: { x1: number; x2: number; y: number; caption: string }[] = [
  { x1: 25, x2: 250, y: 30.5, caption: "Nombre del personaje" },
  { x1: 25, x2: 143, y: 51.5, caption: "Trasfondo" },
  { x1: 148, x2: 250, y: 51.5, caption: "Clase" },
  { x1: 25, x2: 143, y: 72.5, caption: "Especie" },
  { x1: 148, x2: 250, y: 72.5, caption: "Subclase" },
];

/** Separación entre la línea de escritura y la línea base del rótulo. */
const BELOW_LINE = 6.3;

/* ------------------------------------------------------------ decoración */

/** Remate de esquina propio: arco cóncavo hacia adentro con un rombo sobre el vértice. */
function CornerFinial({ x, y, side }: { x: number; y: number; side: 1 | -1 }) {
  const a = 13;
  return (
    <g {...decorative}>
      <path
        d={`M${r2(x + side * 2.5)},${r2(y + a)} Q${r2(x + side * a * 0.95)},${r2(y + a * 0.95)} ${r2(x + side * a)},${r2(y + 2.5)}`}
        style={softStroke(0.7)}
      />
      <path d={diamondPath(x, y, 8, 8)} style={{ ...lineStroke(1), ...paperFill }} />
      <path d={diamondPath(x, y, 3, 3)} style={lineFill} />
    </g>
  );
}

const line = (x1: number, x2: number, y: number, width = 0.8) => (
  <path d={`M${r2(x1)},${r2(y)} H${r2(x2)}`} style={lineStroke(width)} />
);

/** Fragmento SVG de la cabecera de la página 1. Va dentro del `<svg>` de la página, después de `SheetDefs`. */
export function HeaderDecoration() {
  const height = BOTTOM - TOP;
  const deathCx = (VITALS.div2 + VITALS.x + VITALS.w) / 2;
  return (
    <g className="sheet-header" {...decorative}>
      {/* ---------------- Identidad */}
      <Box x={IDENTITY.x} y={TOP} w={IDENTITY.w} h={height} double bevel={6} />
      <CornerFinial x={IDENTITY.x} y={TOP} side={1} />
      {IDENTITY_LINES.map((l) => (
        <g key={l.caption}>
          {line(l.x1, l.x2, l.y)}
          <Caption x={l.x1 + 0.5} y={l.y + BELOW_LINE} text={l.caption} size={5.8} weight={600} />
        </g>
      ))}

      {/* ---------------- Nivel / PX (tapa el borde derecho de la identidad) */}
      <Medallion x={MEDALLION.x} y={MEDALLION.y} w={MEDALLION.w} h={MEDALLION.h} divider={0.605} />
      <Box x={261} y={26.5} w={30} h={20} bevel={3} strokeWidth={0.9} />
      <Caption x={277} y={53} text="Nivel" size={5.6} weight={600} anchor="middle" />
      {line(260, 294, 69.5, 0.7)}
      <Caption x={277} y={75.6} text="PX" size={5.6} weight={600} anchor="middle" />

      {/* ---------------- Clase de armadura */}
      <ArmorClassShield x={SHIELD.x} y={SHIELD.y} w={SHIELD.w} h={SHIELD.h} />
      <Caption x={340} y={20.6} text="Clase de" size={6.1} weight={700} anchor="middle" />
      <Caption x={340} y={27.2} text="Armadura" size={6.1} weight={700} anchor="middle" />
      <Box x={318} y={29} w={41} h={28} bevel={3} strokeWidth={0.7} />
      <Caption x={340} y={67.6} text="Escudo" size={5} anchor="middle" />
      <path
        d={diamondPath(SHIELD_DIAMOND[0] + 4, SHIELD_DIAMOND[1] + 4, 8, 8)}
        style={{ ...lineStroke(0.9), ...paperFill, stroke: "var(--sheet-ink)" }}
      />

      {/* ---------------- Puntos de golpe · Dados de golpe · Muerte */}
      <Box x={VITALS.x} y={TOP} w={VITALS.w} h={height} double bevel={6} />
      <CornerFinial x={VITALS.x + VITALS.w} y={TOP} side={-1} />
      {[VITALS.div1, VITALS.div2].map((x) => (
        <g key={x}>
          <path d={`M${x},${TOP + 2.5} V${BOTTOM - 2.5}`} style={lineStroke(1)} />
          <path d={diamondPath(x, BOTTOM, 4, 4)} style={lineFill} />
        </g>
      ))}

      <Heading x={VITALS.x} y={TOP} w={VITALS.div1 - VITALS.x} text="Puntos de golpe" size={8} />
      <path d={`M432.5,${TOP + 24} V79`} style={softStroke(0.7)} />
      {line(379, 427, 72)}
      <Caption x={379.5} y={78.3} text="Actuales" size={5.6} weight={600} />
      {line(438, 482, 50)}
      <Caption x={438.5} y={56.3} text="Temp" size={5.6} weight={600} />
      {line(438, 482, 72)}
      <Caption x={438.5} y={78.3} text="Máx." size={5.6} weight={600} />

      <Heading
        x={VITALS.div1}
        y={TOP}
        w={VITALS.div2 - VITALS.div1}
        text={"Dados de\ngolpe"}
        size={6.3}
        baseline={10}
      />
      {line(490, 534, 50)}
      <Caption x={491} y={56.3} text="Gastados" size={5.6} weight={600} />
      {line(490, 534, 72)}
      <Caption x={491} y={78.3} text="Máx." size={5.6} weight={600} />

      <Heading
        x={VITALS.div2}
        y={TOP}
        w={VITALS.x + VITALS.w - VITALS.div2}
        text={"T.S.\ncontra\nmuerte"}
        size={6.1}
        baseline={8.8}
      />
      {/* cadena que une los rombos de éxitos y de fallos */}
      {[45, 67].map((y) => (
        <g key={y}>
          <path d={`M541,${y} H573`} style={softStroke(0.8)} />
          <path d={diamondPath(578, y, 3, 3)} style={lineFill} />
        </g>
      ))}
      <Caption x={deathCx - 1.5} y={56.3} text="Éxitos" size={5.6} weight={600} anchor="middle" />
      <Caption x={deathCx - 1.5} y={78.3} text="Fallos" size={5.6} weight={600} anchor="middle" />

      {/* ---------------- Banda divisoria (y ≈ 89–101) */}
      <Band x={8} y={89.5} w={587} h={12} cartouche={150} />
    </g>
  );
}

/* --------------------------------------------------------------- controles */

/** Rombo «Escudo» de la clase de armadura: casilla real sin `data-pdf-id` (no existe en el PDF). */
function ShieldMarker() {
  const [value, setValue] = useField(SHIELD_KEY);
  const checked = value === true;
  return (
    <span className="sheet-marker" data-shape="diamond" data-state={checked ? 1 : 0} style={position(SHIELD_DIAMOND)}>
      <input
        type="checkbox"
        name={SHIELD_KEY}
        aria-label="Escudo"
        checked={checked}
        onChange={() => setValue(!checked)}
        className="sheet-control sheet-marker__input"
      />
      <span className="sheet-marker__drawing" aria-hidden />
    </span>
  );
}

const SECTIONS = new Set<string>(HEADER_SECTIONS);

/** Cuerpo de letra (pt) de los campos de texto de la cabecera. */
const SIZE: Record<string, number> = {
  name: 9.5,
  level: 12,
  xp: 7.5,
  ac: 17,
  hp_current: 18,
};

/** Controles de la cabecera. Devuelve `undefined` para campos de otras secciones (control genérico). */
export function renderHeader(field: Field): ReactNode | undefined {
  if (!SECTIONS.has(field.section)) return undefined;
  const aria = accessibleName(field);
  if (field.type === "checkbox") {
    return <Marker field={field} ariaLabel={aria} shape="diamond" />;
  }
  const size = SIZE[field.key];
  if (field.section === "identity" && field.key !== "level" && field.key !== "xp") {
    return <TextField field={field} ariaLabel={aria} size={size ?? 8.5} />;
  }
  const control = <TextField field={field} ariaLabel={aria} number size={size ?? 9} />;
  if (field.key === "ac") {
    return (
      <>
        {control}
        <ShieldMarker />
      </>
    );
  }
  return control;
}
