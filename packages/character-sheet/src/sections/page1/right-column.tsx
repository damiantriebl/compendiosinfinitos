"use client";

/**
 * Página 1, columna derecha: stats rápidas (iniciativa, velocidad, tamaño, percepción pasiva), tabla de armas y trucos
 * de daño, rasgos de clase, atributos de especie y dotes.
 *
 * - `RightColumnDecoration`: fragmento SVG en pt (necesita `<SheetDefs/>` aparte por las retículas).
 * - `renderRightColumn`: controles propios para esas secciones (`undefined` para el resto).
 *
 * Los marcos se midieron sobre ov-1.png (838 px ≙ 603,12 pt). Cajas de valor, rótulos de columna y retículas
 * se derivan de los bbox del mapa, así envuelven a los campos sin moverlos.
 */
import { DEFAULT_LOCALE, translate, type Locale, type Localized } from "@repo/i18n";
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../localization";
import { useSheetLocale } from "../../state";
import { TextArea } from "../../primitives/text-area";
import { TextField } from "../../primitives/text-field";
import { typedControl } from "../typed-control";
import { FeatsField } from "../catalog-fields";
import { WeaponsForgeButton } from "../forge-fields";
import { Box, Caption, captionWidth, Heading } from "../../primitives/decoration";
import { Grid } from "../../primitives/grid";
import { decorative, diamondPath, lineFill, r2, softStroke } from "../../primitives/svg-common";
import type { Bbox, Field } from "../../types";

/** Secciones del mapa que resuelve este módulo. */
export const RIGHT_COLUMN_SECTIONS = [
  "quick_stats",
  "weapons_and_cantrips",
  "class_features",
  "species_traits",
  "feats",
] as const;

/* ------------------------------------------------------------- geometría */

/** Bordes de la columna derecha (pt). */
const COL = { x: 221.5, end: 591.5 } as const;

const STATS: readonly { statKey: FieldKey; title: Localized }[] = [
  { statKey: "initiative", title: { es: "Iniciativa", en: "Initiative", pt: "Iniciativa" } },
  { statKey: "speed", title: { es: "Velocidad", en: "Speed", pt: "Deslocamento" } },
  { statKey: "size", title: { es: "Tamaño", en: "Size", pt: "Tamanho" } },
  { statKey: "passive_perception", title: { es: "Percepción pasiva", en: "Passive Perception", pt: "Percepção Passiva" } },
];
/** Caja de cada stat: centrada en su campo. */
const STAT = { y: 111.5, w: 84, h: 44.5 } as const;

const WEAPONS_FRAME: Bbox = [COL.x, 164, COL.end - COL.x, 155];
const WEAPON_COLUMNS: readonly { cell: string; title: Localized }[] = [
  { cell: "name", title: { es: "Nombre", en: "Name", pt: "Nome" } },
  // «Bônus de Ataque/CD» no entra en la columna: se abrevia como el español.
  { cell: "attack_bonus_dc", title: { es: "Bonif. atq./CD", en: "Atk Bonus/DC", pt: "Bônus Atq./CD" } },
  { cell: "damage_type", title: { es: "Daño y tipo", en: "Damage & Type", pt: "Dano e Tipo" } },
  { cell: "notes", title: { es: "Notas", en: "Notes", pt: "Notas" } },
];

/** Títulos de las cajas. */
const TEXT = {
  weapons: { es: "Armas y trucos de daño", en: "Weapons & Damage Cantrips", pt: "Armas e Truques de Dano" },
  classFeatures: { es: "Rasgos de clase", en: "Class Features", pt: "Características de Classe" },
  speciesTraits: { es: "Atributos de especie", en: "Species Traits", pt: "Traços de Espécie" },
  feats: { es: "Dotes", en: "Feats", pt: "Talentos" },
} as const satisfies Record<string, Localized>;

const FEATURES_FRAME: Bbox = [COL.x, 327.5, COL.end - COL.x, 232];
const SPECIES_FRAME: Bbox = [COL.x, 568.5, 178, 195];
const FEATS_FRAME: Bbox = [405.5, 568.5, COL.end - 405.5, 195];

const bbox = (key: string): Bbox => {
  const field = FIELDS_BY_KEY[key as FieldKey];
  if (!field) throw new Error(`Campo inexistente en el mapa: ${key}`);
  return field.bbox;
};

/* ------------------------------------------------------------ decoración */

/** Cuerpo del título que entra en `width` sin pasar de `max`. */
const fittingSize = (text: string, width: number, max: number) => Math.min(max, width / captionWidth(text, 1));

function StatBox({ statKey, title: localized }: { statKey: FieldKey; title: Localized }) {
  const title = translate(localized, useSheetLocale());
  const [fx, fy, fw, fh] = bbox(statKey);
  const x = fx + fw / 2 - STAT.w / 2;
  return (
    <g className="sheet-stat">
      <Box x={x} y={STAT.y} w={STAT.w} h={STAT.h} bevel={6} double />
      <Heading
        x={x}
        y={STAT.y}
        w={STAT.w}
        text={title}
        size={fittingSize(title, STAT.w - 12, 6.5)}
        baseline={9.5}
      />
      <Box x={fx - 3} y={fy - 1.5} w={fw + 6} h={fh + 3} bevel={3} strokeWidth={0.8} />
    </g>
  );
}

/** Contorno fino del área escribible con su retícula. */
function GridArea({ area }: { area: Bbox }) {
  const [x, y, w, h] = area;
  return (
    <g {...decorative}>
      <Grid x={x} y={y} w={w} h={h} pattern="lines" />
      <rect x={r2(x)} y={r2(y)} width={r2(w)} height={r2(h)} style={softStroke(0.6)} />
    </g>
  );
}

/** Caja con encabezado y una o más áreas reticuladas (rasgos, especie, dotes). */
function AreaBox({ frame, title, areas, className }: { frame: Bbox; title: string; areas: Bbox[]; className: string }) {
  const [x, y, w, h] = frame;
  return (
    <g className={className}>
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={title} size={7} baseline={11} />
      {areas.map((a) => (
        <GridArea key={a.join(",")} area={a} />
      ))}
    </g>
  );
}

function WeaponsTable() {
  const locale = useSheetLocale();
  const [x, y, w, h] = WEAPONS_FRAME;
  const yColumns = y + 28;
  return (
    <g className="sheet-weapons">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={translate(TEXT.weapons, locale)} size={7} baseline={11.5} />
      {WEAPON_COLUMNS.map(({ cell, title }, i) => {
        const left = bbox(`weapons_and_cantrips.1.${cell}`)[0] + 1.5;
        const next = WEAPON_COLUMNS[i + 1];
        const right = next ? bbox(`weapons_and_cantrips.1.${next.cell}`)[0] : x + w - 6;
        return (
          <Caption
            key={cell}
            x={left}
            y={yColumns}
            text={translate(title, locale)}
            size={5}
            weight={600}
            uppercase={false}
            maxWidth={right - left - 1}
          />
        );
      })}
      <g {...decorative}>
        <path d={`M${r2(x + 6)},${r2(yColumns + 3)} H${r2(x + w - 6)}`} style={softStroke(0.6)} />
        <path d={diamondPath(x + 6, yColumns + 3, 2, 2)} style={lineFill} />
        <path d={diamondPath(x + w - 6, yColumns + 3, 2, 2)} style={lineFill} />
      </g>
    </g>
  );
}

/** Decoración SVG de la columna derecha de la página 1. */
export function RightColumnDecoration() {
  const locale = useSheetLocale();
  const t = (text: Localized) => translate(text, locale);
  return (
    <g className="sheet-right-column">
      {STATS.map((s) => (
        <StatBox key={s.statKey} {...s} />
      ))}
      <WeaponsTable />
      <AreaBox
        className="sheet-class-features"
        frame={FEATURES_FRAME}
        title={t(TEXT.classFeatures)}
        areas={[bbox("class_features_col1"), bbox("class_features_col2")]}
      />
      <AreaBox
        className="sheet-species"
        frame={SPECIES_FRAME}
        title={t(TEXT.speciesTraits)}
        areas={[bbox("species_traits")]}
      />
      <AreaBox className="sheet-feats" frame={FEATS_FRAME} title={t(TEXT.feats)} areas={[bbox("feats")]} />
    </g>
  );
}

/* -------------------------------------------------------------- controles */

const SECTION_SET: ReadonlySet<string> = new Set(RIGHT_COLUMN_SECTIONS);

/**
 * Stats: número grande. Armas: texto sobre línea, con «Agregar de la forja» en la esquina. Rasgos, especie y dotes:
 * área de texto.
 */
export function renderRightColumn(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field, locale);
  // Iniciativa con signo, velocidad con unidad, tamaño de una lista, percepción pasiva entera.
  if (field.section === "quick_stats") {
    return typedControl(field, aria, locale, { size: 12 }) ?? <TextField field={field} ariaLabel={aria} number size={12} />;
  }
  if (field.section === "weapons_and_cantrips") {
    const centered = field.key.endsWith(".attack_bonus_dc");
    const control = <TextField field={field} ariaLabel={aria} line size={7} align={centered ? "center" : "left"} />;
    // «Agregar de la forja» va una sola vez, en la esquina de la tabla (si hay picker y la hoja es editable).
    if (field.key !== "weapons_and_cantrips.1.name") return control;
    return (
      <>
        {control}
        <WeaponsForgeButton />
      </>
    );
  }
  // Las dotes suman el botón «Agregar dote» si quien monta la hoja pasó un `catalogPicker`.
  if (field.key === "feats") return <FeatsField field={field} ariaLabel={aria} size={7} />;
  return <TextArea field={field} ariaLabel={aria} size={7} />;
}
