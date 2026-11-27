"use client";

/**
 * Página 2, columna derecha: aspecto, historia y personalidad (+ alineamiento), idiomas, equipo (+ 3 líneas de
 * sintonización con rombo) y monedas (PC, PP, PE, PO, PPT).
 *
 * Sin overlay de referencia: cada marco envuelve los bbox del mapa con el mismo margen.
 */
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../page/ControlLayer";
import { TextArea } from "../../primitives/text-area";
import { TextField } from "../../primitives/text-field";
import { Box, Caption, Heading } from "../../primitives/decoration";
import { Marker } from "../../primitives/marker";
import { Grid } from "../../primitives/grid";
import { decorative, diamondPath, lineFill, r2, softStroke } from "../../primitives/svg-common";
import type { Bbox, Field } from "../../types";

export const RIGHT_COLUMN_2_SECTIONS = [
  "appearance",
  "backstory_personality",
  "languages",
  "equipment",
  "coins",
] as const;

const COL = { x: 405.5, w: 186 } as const;

/** Marcos verticales [y, alto] de cada caja de la columna. */
const FRAMES = {
  appearance: [10, 96],
  backstory: [114, 200],
  languages: [322, 59],
  equipment: [389, 266],
  coins: [663, 100],
} as const satisfies Record<string, readonly [number, number]>;

const COINS: readonly { coinKey: FieldKey; abbr: string; name: string }[] = [
  { coinKey: "cp", abbr: "PC", name: "cobre" },
  { coinKey: "sp", abbr: "PP", name: "plata" },
  { coinKey: "ep", abbr: "PE", name: "electro" },
  { coinKey: "gp", abbr: "PO", name: "oro" },
  { coinKey: "pp", abbr: "PPT", name: "platino" },
];

const bbox = (key: FieldKey): Bbox => FIELDS_BY_KEY[key].bbox;

function Frame({ frame, title }: { frame: readonly [number, number]; title: string }) {
  const [y, h] = frame;
  return (
    <>
      <Box x={COL.x} y={y} w={COL.w} h={h} bevel={6} double />
      <Heading x={COL.x} y={y} w={COL.w} text={title} size={7} baseline={11} />
    </>
  );
}

function DotsArea({ areaKey }: { areaKey: FieldKey }) {
  const [x, y, w, h] = bbox(areaKey);
  return (
    <g {...decorative}>
      <Grid x={x} y={y} w={w} h={h} />
    </g>
  );
}

function Divider({ y }: { y: number }) {
  const x1 = COL.x + 6;
  const x2 = COL.x + COL.w - 6;
  return (
    <g {...decorative}>
      <path d={`M${r2(x1)},${r2(y)} H${r2(x2)}`} style={softStroke(0.7)} />
      <path d={diamondPath(x1, y, 2, 2)} style={lineFill} />
      <path d={diamondPath(x2, y, 2, 2)} style={lineFill} />
    </g>
  );
}

export function RightColumn2Decoration() {
  const alignment = bbox("alignment");
  const equipment = bbox("equipment");
  const attunement1 = bbox("attunement_1");
  return (
    <g className="sheet-page2-right">
      <g className="sheet-appearance">
        <Frame frame={FRAMES.appearance} title="Aspecto" />
        <DotsArea areaKey="appearance" />
      </g>

      <g className="sheet-backstory">
        <Frame frame={FRAMES.backstory} title="Historia y personalidad" />
        <DotsArea areaKey="backstory_personality" />
        <Caption
          x={alignment[0] + 0.5}
          y={alignment[1] + alignment[3] + 6.3}
          text="Alineamiento"
          size={5.6}
          weight={600}
        />
      </g>

      <g className="sheet-languages">
        <Frame frame={FRAMES.languages} title="Idiomas" />
        <DotsArea areaKey="languages" />
      </g>

      <g className="sheet-equipment">
        <Frame frame={FRAMES.equipment} title="Equipo" />
        <DotsArea areaKey="equipment" />
        <Divider y={equipment[1] + equipment[3] + 3} />
        <Caption x={COL.x + 6} y={attunement1[1] - 3.2} text="Sintonización" size={5.2} weight={600} />
      </g>

      <g className="sheet-coins">
        <Frame frame={FRAMES.coins} title="Monedas" />
        {COINS.map(({ coinKey, abbr, name }) => {
          const [x, y, w, h] = bbox(coinKey);
          const cx = x + w / 2;
          return (
            <g key={coinKey}>
              <Caption x={cx} y={y - 7} text={abbr} size={6} weight={700} anchor="middle" />
              <Box x={x - 2} y={y - 4} w={w + 4} h={h + 8} bevel={3} strokeWidth={0.9} />
              <Caption x={cx} y={y + h + 11.5} text={name} size={4.6} anchor="middle" uppercase={false} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

const SECTION_SET: ReadonlySet<string> = new Set(RIGHT_COLUMN_2_SECTIONS);

export function renderRightColumn2(field: Field): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field);
  if (field.type === "checkbox") return <Marker field={field} ariaLabel={aria} shape="diamond" />;
  if (field.multiline) return <TextArea field={field} ariaLabel={aria} size={7} />;
  if (field.section === "coins") return <TextField field={field} ariaLabel={aria} number size={8} />;
  return <TextField field={field} ariaLabel={aria} line size={7.5} />;
}
