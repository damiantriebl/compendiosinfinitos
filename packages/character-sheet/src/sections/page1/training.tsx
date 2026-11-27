"use client";

/**
 * Página 1, pie de las columnas izquierda y media: «Entrenamiento y competencias con equipo».
 * Armaduras (4 rombos con su nombre), Armas (área) y Herramientas (línea).
 *
 * El marco se midió sobre ov-1.png; los rótulos se ubican a partir de los bbox del mapa.
 */
import { DEFAULT_LOCALE, translate, type Locale, type Localized } from "@repo/i18n";
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../localization";
import { useSheetLocale } from "../../state";
import { TextArea } from "../../primitives/text-area";
import { TextField } from "../../primitives/text-field";
import { Box, Caption, Heading } from "../../primitives/decoration";
import { Marker } from "../../primitives/marker";
import { Grid } from "../../primitives/grid";
import { decorative, diamondPath, lineFill, r2, softStroke } from "../../primitives/svg-common";
import type { Bbox, Field } from "../../types";

export const TRAINING_SECTIONS = ["equipment_training"] as const;

const FRAME: Bbox = [11.5, 617.5, 198, 146];

const ARMOR: readonly { armorKey: FieldKey; name: Localized }[] = [
  { armorKey: "armor_light", name: { es: "Ligeras", en: "Light", pt: "Leve" } },
  { armorKey: "armor_medium", name: { es: "Medias", en: "Medium", pt: "Média" } },
  { armorKey: "armor_heavy", name: { es: "Pesadas", en: "Heavy", pt: "Pesada" } },
  { armorKey: "shields", name: { es: "Escudos", en: "Shields", pt: "Escudos" } },
];

const TEXT = {
  title: {
    es: "Entrenamiento y competencias con equipo",
    en: "Equipment Training & Proficiencies",
    pt: "Treinamento e Proficiências com Equipamento",
  },
  // La hoja oficial dice «Armor Training» / «Treinamento com Armaduras»; antes de los rombos solo entra una palabra.
  armor: { es: "Armaduras", en: "Armor", pt: "Armaduras" },
  weapons: { es: "Armas", en: "Weapons", pt: "Armas" },
  tools: { es: "Herramientas", en: "Tools", pt: "Ferramentas" },
} as const satisfies Record<string, Localized>;

const bbox = (key: FieldKey): Bbox => FIELDS_BY_KEY[key].bbox;

/** Recorta un área al interior del marco (algunos campos del mapa pisan el borde). */
const inside = ([bx, by, bw, bh]: Bbox): Bbox => {
  const x0 = Math.max(bx, FRAME[0] + 4.5);
  const x1 = Math.min(bx + bw, FRAME[0] + FRAME[2] - 4.5);
  return [x0, by, x1 - x0, bh];
};

/** Filete con rombitos en las puntas, de borde a borde del marco. */
function Divider({ y }: { y: number }) {
  const [x, , w] = FRAME;
  return (
    <g {...decorative}>
      <path d={`M${r2(x + 5)},${r2(y)} H${r2(x + w - 5)}`} style={softStroke(0.7)} />
      <path d={diamondPath(x + 5, y, 2, 2)} style={lineFill} />
      <path d={diamondPath(x + w - 5, y, 2, 2)} style={lineFill} />
    </g>
  );
}

export function TrainingDecoration() {
  const locale = useSheetLocale();
  const t = (text: Localized) => translate(text, locale);
  const [x, y, w, h] = FRAME;
  const weapons = inside(bbox("weapons"));
  const tools = inside(bbox("tools"));
  const diamond = bbox("armor_light");
  const armorBaseline = diamond[1] + diamond[3] / 2 + 1.9;
  return (
    <g className="sheet-training">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={t(TEXT.title)} size={5.6} baseline={10.5} />

      <Caption
        x={x + 5}
        y={armorBaseline}
        text={t(TEXT.armor)}
        size={5}
        weight={600}
        maxWidth={bbox("armor_light")[0] - x - 7}
      />
      {ARMOR.map(({ armorKey, name }, i) => {
        const [bx, , bw] = bbox(armorKey);
        const next = ARMOR[i + 1];
        const right = next ? bbox(next.armorKey)[0] : x + w - 3;
        return (
          <Caption
            key={armorKey}
            x={bx + bw + 1.8}
            y={armorBaseline}
            text={t(name)}
            size={4.8}
            uppercase={false}
            maxWidth={right - (bx + bw + 1.8) - 1.5}
          />
        );
      })}

      <Divider y={weapons[1] - 9} />
      <Caption x={x + 5} y={weapons[1] - 2} text={t(TEXT.weapons)} size={5} weight={600} maxWidth={w - 10} />
      <g {...decorative}>
        <Grid x={weapons[0]} y={weapons[1]} w={weapons[2]} h={weapons[3]} />
        <rect x={weapons[0]} y={weapons[1]} width={weapons[2]} height={weapons[3]} style={softStroke(0.6)} />
      </g>

      <Divider y={tools[1] - 9} />
      <Caption x={x + 5} y={tools[1] - 2} text={t(TEXT.tools)} size={5} weight={600} maxWidth={w - 10} />
      <rect {...decorative} x={tools[0]} y={tools[1]} width={tools[2]} height={tools[3]} style={softStroke(0.6)} />
    </g>
  );
}

const SECTION_SET: ReadonlySet<string> = new Set(TRAINING_SECTIONS);

/** Armaduras: rombo. Armas: área de texto. Herramientas: texto de una línea. */
export function renderTraining(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field, locale);
  if (field.type === "checkbox") return <Marker field={field} ariaLabel={aria} shape="diamond" />;
  if (field.multiline) return <TextArea field={field} ariaLabel={aria} size={7} />;
  return <TextField field={field} ariaLabel={aria} size={7.5} />;
}
