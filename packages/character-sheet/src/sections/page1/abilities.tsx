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
import { DEFAULT_LOCALE, translate, type Locale, type Localized } from "@repo/i18n";
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../localization";
import { useSheetLocale } from "../../state";
import { AbilityCircle, Box, Caption, Heading } from "../../primitives/decoration";
import { TextField } from "../../primitives/text-field";
import { typedControl } from "../typed-control";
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
  name: Localized;
  /** Cuerpo en pt cuando el nombre no entra a 5,5. */
  size?: number;
}

interface Card {
  ability: Ability;
  title: Localized;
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
    title: { es: "Fuerza", en: "Strength", pt: "Força" },
    frame: [LEFT_COL.x, 188.6, LEFT_COL.w, 107.9],
    skills: [{ key: "athletics", name: { es: "Atletismo", en: "Athletics", pt: "Atletismo" } }],
  },
  {
    ability: "dex",
    title: { es: "Destreza", en: "Dexterity", pt: "Destreza" },
    frame: [LEFT_COL.x, 306, LEFT_COL.w, 136.5],
    skills: [
      { key: "acrobatics", name: { es: "Acrobacias", en: "Acrobatics", pt: "Acrobacia" } },
      { key: "sleight_of_hand", name: { es: "Juego de manos", en: "Sleight of Hand", pt: "Prestidigitação" } },
      { key: "stealth", name: { es: "Sigilo", en: "Stealth", pt: "Furtividade" } },
    ],
  },
  {
    ability: "con",
    title: { es: "Constitución", en: "Constitution", pt: "Constituição" },
    frame: [LEFT_COL.x, 452, LEFT_COL.w, 88.5],
    skills: [],
  },
  {
    ability: "int",
    title: { es: "Inteligencia", en: "Intelligence", pt: "Inteligência" },
    frame: [MIDDLE_COL.x, 111, MIDDLE_COL.w, 164.5],
    skills: [
      { key: "arcana", name: { es: "Conocimiento\narcano", en: "Arcana", pt: "Arcanismo" } },
      { key: "history", name: { es: "Historia", en: "History", pt: "História" } },
      { key: "investigation", name: { es: "Investigación", en: "Investigation", pt: "Investigação" } },
      { key: "nature", name: { es: "Naturaleza", en: "Nature", pt: "Natureza" } },
      { key: "religion", name: { es: "Religión", en: "Religion", pt: "Religião" } },
    ],
  },
  {
    ability: "wis",
    title: { es: "Sabiduría", en: "Wisdom", pt: "Sabedoria" },
    frame: [MIDDLE_COL.x, 284.4, MIDDLE_COL.w, 164.6],
    skills: [
      { key: "medicine", name: { es: "Medicina", en: "Medicine", pt: "Medicina" } },
      { key: "perception", name: { es: "Percepción", en: "Perception", pt: "Percepção" } },
      { key: "insight", name: { es: "Perspicacia", en: "Insight", pt: "Intuição" } },
      { key: "survival", name: { es: "Supervivencia", en: "Survival", pt: "Sobrevivência" } },
      {
        key: "animal_handling",
        name: { es: "Trato con animales", en: "Animal Handling", pt: "Lidar com Animais" },
        size: 5,
      },
    ],
  },
  {
    ability: "cha",
    title: { es: "Carisma", en: "Charisma", pt: "Carisma" },
    frame: [MIDDLE_COL.x, 458.5, MIDDLE_COL.w, 151],
    skills: [
      { key: "deception", name: { es: "Engaño", en: "Deception", pt: "Enganação" } },
      { key: "performance", name: { es: "Interpretación", en: "Performance", pt: "Atuação" } },
      { key: "intimidation", name: { es: "Intimidación", en: "Intimidation", pt: "Intimidação" } },
      { key: "persuasion", name: { es: "Persuasión", en: "Persuasion", pt: "Persuasão" } },
    ],
  },
];

/** Textos de la decoración que no son de una tarjeta en particular. */
const TEXT = {
  score: { es: "Puntuación", en: "Score", pt: "Valor" },
  savingThrow: { es: "Tirada de salvación", en: "Saving Throw", pt: "Teste de Resistência" },
  proficiencyBonus: { es: "Bonificador por\ncompetencia", en: "Proficiency\nBonus", pt: "Bônus de\nProficiência" },
  heroicInspiration: { es: "Inspiración\nheroica", en: "Heroic\nInspiration", pt: "Inspiração\nHeroica" },
} as const satisfies Record<string, Localized>;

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

/**
 * Rótulo de una fila (salvación o habilidad), a la derecha del valor. `right` es el borde derecho de la tarjeta:
 * si el texto (una traducción larga) no entra hasta ahí, se achica.
 */
function RowCaption({ ability, rowKey, text, right, size = 5.5, weight = 400 }: {
  ability: Ability;
  rowKey: string;
  text: string;
  right: number;
  size?: number;
  weight?: 400 | 500 | 600 | 700;
}) {
  const value = bbox(`${ability}.${rowKey}`);
  const prof = bbox(`${ability}.${rowKey}_prof`);
  const x = value[0] + value[2] + 2.2;
  const maxWidth = right - 4 - x;
  // El círculo y el valor no siempre comparten centro en el mapa: el rótulo va entre ambos.
  const baseline = (middle(prof) + middle(value)) / 2 + size * 0.36;
  const lines = text.split("\n");
  // Dos líneas: se centran sobre la fila.
  const y0 = baseline - ((lines.length - 1) * size * 1.1) / 2;
  return (
    <>
      {lines.map((l, i) => (
        <Caption
          key={l}
          x={x}
          y={y0 + i * size * 1.1}
          text={l}
          size={size}
          weight={weight}
          uppercase={false}
          maxWidth={maxWidth}
        />
      ))}
    </>
  );
}

function AbilityCard({ ability, title, frame, skills }: Card) {
  const locale = useSheetLocale();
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
      <Heading x={x} y={y} w={w} text={translate(title, locale)} size={7.5} baseline={10.7} rule={false} />
      <AbilityCircle cx={cx} cy={cy} r={16} box={box} />
      <Caption x={box[0] + box[2] / 2} y={box[1] + box[3] + 6.5} text={translate(TEXT.score, locale)} size={4.3} anchor="middle" />
      <Divider x={x} w={w} y={save[1] - 4.5} />
      <RowCaption
        ability={ability}
        rowKey="save"
        text={translate(TEXT.savingThrow, locale)}
        right={x + w}
        size={4.9}
        weight={600}
      />
      {skills.length > 0 && (
        <>
          <Divider x={x} w={w} y={save[1] + 16} />
          {skills.map((s) => (
            <RowCaption
              key={s.key}
              ability={ability}
              rowKey={s.key}
              text={translate(s.name, locale)}
              right={x + w}
              size={s.size}
            />
          ))}
        </>
      )}
    </g>
  );
}

function ProficiencyBonusCard() {
  const locale = useSheetLocale();
  const [x, y, w, h] = BONUS_FRAME;
  const [bx, by, bw, bh] = bbox("proficiency_bonus");
  const cy = by + bh / 2;
  return (
    <g className="sheet-proficiency-bonus">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={translate(TEXT.proficiencyBonus, locale)} size={6.4} baseline={9.6} />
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
  const locale = useSheetLocale();
  const [x, y, w, h] = INSPIRATION_FRAME;
  const m = bbox("heroic_inspiration");
  const cx = m[0] + m[2] / 2;
  const cy = middle(m);
  return (
    <g className="sheet-inspiration">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={translate(TEXT.heroicInspiration, locale)} size={7} baseline={10.4} />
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
export function renderAbilities(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field, locale);
  if (field.type === "checkbox") {
    if (field.section === "heroic_inspiration") return <Marker field={field} ariaLabel={aria} shape="diamond" />;
    const isSave = field.key.endsWith(".save_prof");
    return <Marker field={field} ariaLabel={aria} shape="circle" triState={!isSave} />;
  }
  // Todo es número: puntuación 1–30; modificador, salvación y habilidades con signo («+3»).
  if (field.key === "proficiency_bonus" || field.key.endsWith(".mod")) {
    return typedControl(field, aria, locale) ?? <TextField field={field} ariaLabel={aria} number />;
  }
  if (field.key.endsWith(".score")) {
    return typedControl(field, aria, locale, { size: 9 }) ?? <TextField field={field} ariaLabel={aria} number size={9} />;
  }
  return (
    typedControl(field, aria, locale, { line: true, align: "center", size: 7 })
    ?? <TextField field={field} ariaLabel={aria} line align="center" size={7} />
  );
}
