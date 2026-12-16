"use client";

/**
 * Página 2, columna derecha: aspecto, historia y personalidad (+ alineamiento), idiomas, equipo (+ 3 líneas de
 * sintonización con rombo) y monedas (PC, PP, PE, PO, PPT).
 *
 * Sin overlay de referencia: cada marco envuelve los bbox del mapa con el mismo margen.
 */
import { DEFAULT_LOCALE, translate, type Locale, type Localized } from "@repo/i18n";
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../localization";
import { useSheetLocale } from "../../state";
import { MarkdownArea } from "../../primitives/markdown-area";
import { TextArea } from "../../primitives/text-area";
import { TextField } from "../../primitives/text-field";
import { EquipmentField } from "../catalog-fields";
import { typedControl } from "../typed-control";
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

const COINS: readonly { coinKey: FieldKey; abbr: Localized; name: Localized }[] = [
  { coinKey: "cp", abbr: { es: "PC", en: "CP", pt: "PC" }, name: { es: "cobre", en: "copper", pt: "cobre" } },
  { coinKey: "sp", abbr: { es: "PP", en: "SP", pt: "PP" }, name: { es: "plata", en: "silver", pt: "prata" } },
  { coinKey: "ep", abbr: { es: "PE", en: "EP", pt: "PE" }, name: { es: "electro", en: "electrum", pt: "electro" } },
  { coinKey: "gp", abbr: { es: "PO", en: "GP", pt: "PO" }, name: { es: "oro", en: "gold", pt: "ouro" } },
  { coinKey: "pp", abbr: { es: "PPT", en: "PP", pt: "PL" }, name: { es: "platino", en: "platinum", pt: "platina" } },
];

const TEXT = {
  appearance: { es: "Aspecto", en: "Appearance", pt: "Aparência" },
  backstory: { es: "Historia y personalidad", en: "Backstory & Personality", pt: "História e Personalidade" },
  alignment: { es: "Alineamiento", en: "Alignment", pt: "Tendência" },
  languages: { es: "Idiomas", en: "Languages", pt: "Idiomas" },
  equipment: { es: "Equipo", en: "Equipment", pt: "Equipamento" },
  attunement: { es: "Sintonización", en: "Magic Item Attunement", pt: "Sintonização com Itens Mágicos" },
  coins: { es: "Monedas", en: "Coins", pt: "Moedas" },
} as const satisfies Record<string, Localized>;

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
  const locale = useSheetLocale();
  const t = (text: Localized) => translate(text, locale);
  const alignment = bbox("alignment");
  const equipment = bbox("equipment");
  const attunement1 = bbox("attunement_1");
  return (
    <g className="sheet-page2-right">
      <g className="sheet-appearance">
        <Frame frame={FRAMES.appearance} title={t(TEXT.appearance)} />
        <DotsArea areaKey="appearance" />
      </g>

      <g className="sheet-backstory">
        <Frame frame={FRAMES.backstory} title={t(TEXT.backstory)} />
        <DotsArea areaKey="backstory_personality" />
        <Caption
          x={alignment[0] + 0.5}
          y={alignment[1] + alignment[3] + 6.3}
          text={t(TEXT.alignment)}
          size={5.6}
          weight={600}
        />
      </g>

      <g className="sheet-languages">
        <Frame frame={FRAMES.languages} title={t(TEXT.languages)} />
        <DotsArea areaKey="languages" />
      </g>

      <g className="sheet-equipment">
        <Frame frame={FRAMES.equipment} title={t(TEXT.equipment)} />
        <DotsArea areaKey="equipment" />
        <Divider y={equipment[1] + equipment[3] + 3} />
        <Caption
          x={COL.x + 6}
          y={attunement1[1] - 3.2}
          text={t(TEXT.attunement)}
          size={5.2}
          weight={600}
          maxWidth={COL.w - 12}
        />
      </g>

      <g className="sheet-coins">
        <Frame frame={FRAMES.coins} title={t(TEXT.coins)} />
        {COINS.map(({ coinKey, abbr, name }) => {
          const [x, y, w, h] = bbox(coinKey);
          const cx = x + w / 2;
          return (
            <g key={coinKey}>
              <Caption x={cx} y={y - 7} text={t(abbr)} size={6} weight={700} anchor="middle" />
              <Box x={x - 2} y={y - 4} w={w + 4} h={h + 8} bevel={3} strokeWidth={0.9} />
              <Caption
                x={cx}
                y={y + h + 11.5}
                text={t(name)}
                size={4.6}
                anchor="middle"
                uppercase={false}
                maxWidth={w + 6}
              />
            </g>
          );
        })}
      </g>
    </g>
  );
}

const SECTION_SET: ReadonlySet<string> = new Set(RIGHT_COLUMN_2_SECTIONS);

export function renderRightColumn2(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field, locale);
  if (field.type === "checkbox") return <Marker field={field} ariaLabel={aria} shape="diamond" />;
  // La historia se escribe en Markdown: se ve formateada y se edita cruda.
  if (field.key === "backstory_personality") return <MarkdownArea field={field} ariaLabel={aria} size={7} />;
  // El equipo suma «Agregar del herbolario» y «Agregar de la forja» (`docs/specs/herbarium.md`,
  // `docs/specs/forge.md`).
  if (field.key === "equipment") return <EquipmentField field={field} ariaLabel={aria} size={7} />;
  if (field.multiline) return <TextArea field={field} ariaLabel={aria} size={7} />;
  // Monedas: enteros. Alineamiento: lista cerrada.
  if (field.section === "coins") {
    return typedControl(field, aria, locale, { size: 8 }) ?? <TextField field={field} ariaLabel={aria} number size={8} />;
  }
  return typedControl(field, aria, locale, { line: true, size: 7.5, align: "left" }) ?? <TextField field={field} ariaLabel={aria} line size={7.5} />;
}
