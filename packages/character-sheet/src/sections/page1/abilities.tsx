"use client";

/**
 * Página 1, columnas izquierda y media: bonificador por competencia, las seis tarjetas de atributo
 * (con tirada de salvación y habilidades) e inspiración heroica.
 *
 * - `AbilitiesDecoration`: fragmento SVG en pt (va dentro del `<svg>` de la página; necesita `<SheetDefs/>` aparte).
 * - `renderAbilities`: controles propios para los campos de esas secciones (`undefined` para el resto).
 *
 * La geometría de los marcos sale de medir ov-1.png; la de círculos, cajas y rótulos se deriva de los bbox
 * del mapa (`FIELDS_BY_KEY`), así todo envuelve a los campos sin moverlos.
 * Es "use client" para que una página server pueda pasar `renderAbilities` como referencia de cliente.
 */
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../page/ControlLayer";
import { AbilityCircle, Box, Caption, Heading } from "../../primitives/decoration";
import { TextField } from "../../primitives/text-field";
import { Marker } from "../../primitives/marker";
import {
  beveledPath,
  decorative,
  diamondPath,
  lineFill,
  lineStroke,
  paperFill,
  r2,
  softStroke,
  spindlePath,
} from "../../primitives/svg-common";
import type { Bbox, Field } from "../../types";

/* ------------------------------------------------------------------ datos */

type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

interface Skill {
  /** Parte de la clave después de `<atributo>.` */
  key: string;
  /** Nombre en minúscula como en el original. Un `\n` lo parte en dos líneas. */
  name: string;
  /** Cuerpo en pt cuando el nombre no entra a 5,5. */
  size?: number;
}

interface Card {
  ability: Ability;
  title: string;
  /**
   * Marco exterior medido sobre ov-1.png [x, y, w, h]. El borde superior es el de la pestaña del título
   * (la línea base del título queda 10,7 pt más abajo, como en el original).
   */
  frame: Bbox;
  skills: Skill[];
}

/** Columnas medidas sobre el original (pt). */
const LEFT_COL = { x: 11.5, w: 92 } as const;
const MIDDLE_COL = { x: 118, w: 91.5 } as const;

const CARDS: readonly Card[] = [
  {
    ability: "str",
    title: "Fuerza",
    frame: [LEFT_COL.x, 188.6, LEFT_COL.w, 107.9],
    skills: [{ key: "athletics", name: "Atletismo" }],
  },
  {
    ability: "dex",
    title: "Destreza",
    frame: [LEFT_COL.x, 306, LEFT_COL.w, 136.5],
    skills: [
      { key: "acrobatics", name: "Acrobacias" },
      { key: "sleight_of_hand", name: "Juego de manos" },
      { key: "stealth", name: "Sigilo" },
    ],
  },
  {
    ability: "con",
    title: "Constitución",
    frame: [LEFT_COL.x, 452, LEFT_COL.w, 88.5],
    skills: [],
  },
  {
    ability: "int",
    title: "Inteligencia",
    frame: [MIDDLE_COL.x, 111, MIDDLE_COL.w, 164.5],
    skills: [
      { key: "arcana", name: "Conocimiento\narcano" },
      { key: "history", name: "Historia" },
      { key: "investigation", name: "Investigación" },
      { key: "nature", name: "Naturaleza" },
      { key: "religion", name: "Religión" },
    ],
  },
  {
    ability: "wis",
    title: "Sabiduría",
    frame: [MIDDLE_COL.x, 284.4, MIDDLE_COL.w, 164.6],
    skills: [
      { key: "medicine", name: "Medicina" },
      { key: "perception", name: "Percepción" },
      { key: "insight", name: "Perspicacia" },
      { key: "survival", name: "Supervivencia" },
      { key: "animal_handling", name: "Trato con animales", size: 5 },
    ],
  },
  {
    ability: "cha",
    title: "Carisma",
    frame: [MIDDLE_COL.x, 458.5, MIDDLE_COL.w, 151],
    skills: [
      { key: "deception", name: "Engaño" },
      { key: "performance", name: "Interpretación" },
      { key: "intimidation", name: "Intimidación" },
      { key: "persuasion", name: "Persuasión" },
    ],
  },
];

/** Marcos de las dos cajas chicas de la columna izquierda. */
const BONUS_FRAME: Bbox = [LEFT_COL.x, 111.5, LEFT_COL.w, 67];
const INSPIRATION_FRAME: Bbox = [LEFT_COL.x, 551.5, LEFT_COL.w, 53];

/** Secciones del mapa que resuelve este módulo. */
export const ABILITY_SECTIONS = [
  "proficiency_bonus",
  "ability_str",
  "ability_dex",
  "ability_con",
  "ability_int",
  "ability_wis",
  "ability_cha",
  "heroic_inspiration",
] as const;

const bbox = (key: string): Bbox => {
  const field = FIELDS_BY_KEY[key as FieldKey];
  if (!field) throw new Error(`Campo inexistente en el mapa: ${key}`);
  return field.bbox;
};

/** Centro vertical de un bbox. */
const middle = ([, y, , h]: Bbox) => y + h / 2;

/* ------------------------------------------------------------- decoración */

/** Filete horizontal fino dentro de una tarjeta, con rombitos en las puntas. */
function Divider({ x, w, y }: { x: number; w: number; y: number }) {
  return (
    <g {...decorative}>
      <path d={`M${r2(x + 5)},${r2(y)} H${r2(x + w - 5)}`} style={softStroke(0.7)} />
      <path d={diamondPath(x + 5, y, 2, 2)} style={lineFill} />
      <path d={diamondPath(x + w - 5, y, 2, 2)} style={lineFill} />
    </g>
  );
}

/** Rótulo de una fila (salvación o habilidad), a la derecha del valor. */
function RowCaption({ ability, rowKey, text, size = 5.5, weight = 400 }: {
  ability: Ability;
  rowKey: string;
  text: string;
  size?: number;
  weight?: 400 | 500 | 600 | 700;
}) {
  const value = bbox(`${ability}.${rowKey}`);
  const prof = bbox(`${ability}.${rowKey}_prof`);
  const x = value[0] + value[2] + 2.2;
  // El círculo y el valor no siempre comparten centro en el mapa: el rótulo va entre ambos.
  const baseline = (middle(prof) + middle(value)) / 2 + size * 0.36;
  const lines = text.split("\n");
  // Dos líneas: se centran sobre la fila.
  const y0 = baseline - ((lines.length - 1) * size * 1.1) / 2;
  return (
    <>
      {lines.map((l, i) => (
        <Caption key={l} x={x} y={y0 + i * size * 1.1} text={l} size={size} weight={weight} uppercase={false} />
      ))}
    </>
  );
}

function AbilityCard({ ability, title, frame, skills }: Card) {
  const [x, y, w] = frame;
  const mod = bbox(`${ability}.mod`);
  const score = bbox(`${ability}.score`);
  const save = bbox(`${ability}.save`);
  const cx = mod[0] + mod[2] / 2;
  const cy = middle(mod);
  const box: Bbox = [score[0] - 1.5, score[1] - 1.5, score[2] + 3, score[3] + 3];
  return (
    <g className={`sheet-ability-card sheet-ability-card--${ability}`}>
      <Box x={x} y={y} w={w} h={frame[3]} bevel={6} double />
      <Heading x={x} y={y} w={w} text={title} size={7.5} baseline={10.7} rule={false} />
      <AbilityCircle cx={cx} cy={cy} r={16} box={box} />
      <Caption x={box[0] + box[2] / 2} y={box[1] + box[3] + 6.5} text="Puntuación" size={4.3} anchor="middle" />
      <Divider x={x} w={w} y={save[1] - 4.5} />
      <RowCaption ability={ability} rowKey="save" text="Tirada de salvación" size={4.9} weight={600} />
      {skills.length > 0 && (
        <>
          <Divider x={x} w={w} y={save[1] + 16} />
          {skills.map((s) => (
            <RowCaption key={s.key} ability={ability} rowKey={s.key} text={s.name} size={s.size} />
          ))}
        </>
      )}
    </g>
  );
}

function ProficiencyBonusCard() {
  const [x, y, w, h] = BONUS_FRAME;
  const [bx, by, bw, bh] = bbox("proficiency_bonus");
  const cy = by + bh / 2;
  return (
    <g className="sheet-proficiency-bonus">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={"Bonificador por\ncompetencia"} size={6.4} baseline={9.6} />
      <path d={spindlePath(x + 9, bx - 5, cy, 1.6)} style={lineFill} {...decorative} />
      <path d={spindlePath(bx + bw + 5, x + w - 9, cy, 1.6)} style={lineFill} {...decorative} />
      <path
        {...decorative}
        d={beveledPath(bx - 2.5, by - 2, bw + 5, bh + 4, 3.5)}
        style={{ ...lineStroke(1.3), ...paperFill }}
      />
      <path {...decorative} d={beveledPath(bx - 0.5, by, bw + 1, bh, 2)} style={softStroke(0.6)} />
    </g>
  );
}

function InspirationCard() {
  const [x, y, w, h] = INSPIRATION_FRAME;
  const m = bbox("heroic_inspiration");
  const cx = m[0] + m[2] / 2;
  const cy = middle(m);
  return (
    <g className="sheet-inspiration">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={"Inspiración\nheroica"} size={7} baseline={10.4} />
      {/* engaste en rombo alrededor de la casilla, con husos hacia los lados */}
      <g {...decorative}>
        <path d={spindlePath(x + 10, cx - 11, cy, 1.8)} style={lineFill} />
        <path d={spindlePath(cx + 11, x + w - 10, cy, 1.8)} style={lineFill} />
        <path d={diamondPath(cx, cy, 20, 20)} style={{ ...lineStroke(1.2), ...paperFill }} />
        <path d={diamondPath(cx, cy, 15.5, 15.5)} style={softStroke(0.6)} />
      </g>
    </g>
  );
}

/** Decoración SVG de las columnas izquierda y media de la página 1. */
export function AbilitiesDecoration() {
  return (
    <g className="sheet-abilities">
      <ProficiencyBonusCard />
      {CARDS.map((c) => (
        <AbilityCard key={c.ability} {...c} />
      ))}
      <InspirationCard />
    </g>
  );
}

/* -------------------------------------------------------------- controles */

const SECTION_SET: ReadonlySet<string> = new Set(ABILITY_SECTIONS);

/**
 * Control propio de cada campo de estas secciones; `undefined` para los demás (control genérico).
 * Mod, puntuación y BC: número. Salvación y habilidades: texto centrado sobre línea.
 * Competencia en salvación: círculo; en habilidad: círculo triestado (pericia). Inspiración: rombo.
 */
export function renderAbilities(field: Field): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field);
  if (field.type === "checkbox") {
    if (field.section === "heroic_inspiration") return <Marker field={field} ariaLabel={aria} shape="diamond" />;
    const isSave = field.key.endsWith(".save_prof");
    return <Marker field={field} ariaLabel={aria} shape="circle" triState={!isSave} />;
  }
  if (field.key === "proficiency_bonus" || field.key.endsWith(".mod")) {
    return <TextField field={field} ariaLabel={aria} number />;
  }
  if (field.key.endsWith(".score")) {
    return <TextField field={field} ariaLabel={aria} number size={9} />;
  }
  return <TextField field={field} ariaLabel={aria} line align="center" size={7} />;
}
