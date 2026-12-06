"use client";

/**
 * Página 2, columna principal: aptitud mágica (atributo + 3 cajas), espacios de conjuro (niveles 1–9 con total y
 * rombos de gastados) y la tabla «Trucos y conjuros preparados» (30 filas).
 *
 * No hay overlay de referencia de esta página: los marcos se apoyan en los bbox del mapa y en el brief.
 */
import { DEFAULT_LOCALE, translate, type Locale, type Localized } from "@repo/i18n";
import type { ReactNode } from "react";
import { FIELDS_BY_KEY, type FieldKey } from "../../generated/fields.gen";
import { accessibleName } from "../../localization";
import { useSheetLocale } from "../../state";
import { TextField } from "../../primitives/text-field";
import { typedControl } from "../typed-control";
import { SpellNameField } from "../catalog-fields";
import { Box, Caption, fitSize, Heading } from "../../primitives/decoration";
import { Marker } from "../../primitives/marker";
import { decorative, diamondPath, lineFill, lineStroke, r2, softStroke } from "../../primitives/svg-common";
import type { Bbox, Field } from "../../types";

export const SPELL_SECTIONS = ["spellcasting", "spell_slots", "cantrips_and_spells"] as const;

/* ------------------------------------------------------------- geometría */

/** Bloque superior (aptitud + espacios) y divisor entre ambos. */
const MAGIC_FRAME: Bbox = [11.5, 10, 388, 121];
const MAGIC_DIVIDER = 160;
const TABLE_FRAME: Bbox = [11.5, 139, 388, 626];

/** Rótulos de las tres cajas de aptitud mágica: siempre en dos renglones. */
const SPELLCASTING_BOXES: readonly { boxKey: FieldKey; caption: Localized }[] = [
  {
    boxKey: "spellcasting_mod",
    caption: { es: "Modificador por\naptitud mágica", en: "Spellcasting\nModifier", pt: "Modificador de\nConjuração" },
  },
  {
    boxKey: "spell_save_dc",
    caption: { es: "CD de salvación\nde conjuros", en: "Spell Save\nDC", pt: "CD de Resistência\nde Magia" },
  },
  {
    boxKey: "spell_attack_bonus",
    caption: { es: "Bonificador de\nataque de conjuros", en: "Spell Attack\nBonus", pt: "Bônus de Ataque\nde Magia" },
  },
];

/** Columnas de la tabla: celda de la fila, rótulo (un `\n` lo parte) y si va centrado sobre la celda. */
const SPELL_COLUMNS: readonly { cell: string; title: Localized; centered?: boolean }[] = [
  { cell: "level", title: { es: "Nivel", en: "Level", pt: "Nível" }, centered: true },
  { cell: "name", title: { es: "Nombre", en: "Name", pt: "Nome" } },
  // Abreviado: la columna mide ~30 pt.
  { cell: "casting_time", title: { es: "Tiempo\nde lanz.", en: "Casting\nTime", pt: "Tempo de\nConjur." } },
  { cell: "range", title: { es: "Alcance", en: "Range", pt: "Alcance" } },
  { cell: "concentration", title: { es: "C", en: "C", pt: "C" }, centered: true },
  { cell: "ritual", title: { es: "R", en: "R", pt: "R" }, centered: true },
  { cell: "material", title: { es: "M", en: "M", pt: "M" }, centered: true },
  { cell: "notes", title: { es: "Notas", en: "Notes", pt: "Notas" } },
];

const TEXT = {
  spellcastingAbility: { es: "Aptitud mágica", en: "Spellcasting Ability", pt: "Atributo de Conjuração" },
  spellSlots: { es: "Espacios de conjuro", en: "Spell Slots", pt: "Espaços de Magia" },
  level: { es: "Niv.", en: "Lvl", pt: "Nív." },
  total: { es: "Total", en: "Total", pt: "Total" },
  expended: { es: "Gastados", en: "Expended", pt: "Gastos" },
  spells: { es: "Trucos y conjuros preparados", en: "Cantrips & Prepared Spells", pt: "Truques e Magias Preparadas" },
} as const satisfies Record<string, Localized>;

const bbox = (key: string): Bbox => {
  const field = FIELDS_BY_KEY[key as FieldKey];
  if (!field) throw new Error(`Campo inexistente en el mapa: ${key}`);
  return field.bbox;
};

/* ------------------------------------------------------------ decoración */

/** Varias líneas de rótulo apiladas a partir de una línea base. */
function MultilineCaption({ x, y, text, size, weight = 500, uppercase = true, anchor = "start", maxWidth }: {
  x: number;
  y: number;
  text: string;
  size: number;
  weight?: 400 | 500 | 600 | 700;
  uppercase?: boolean;
  anchor?: "start" | "middle";
  /** Ancho disponible: todas las líneas se achican igual para que entre la más larga. */
  maxWidth?: number;
}) {
  const fitted = maxWidth === undefined ? size : fitSize(text, size, maxWidth, uppercase);
  return (
    <>
      {text.split("\n").map((l, i) => (
        <Caption
          key={l}
          x={x}
          y={y + i * size * 1.15}
          text={l}
          size={fitted}
          maxWidth={maxWidth}
          weight={weight}
          uppercase={uppercase}
          anchor={anchor}
        />
      ))}
    </>
  );
}

function MagicBlock() {
  const locale = useSheetLocale();
  const t = (text: Localized) => translate(text, locale);
  const [x, y, w, h] = MAGIC_FRAME;
  const ability = bbox("spellcasting_ability");
  const xSlots = MAGIC_DIVIDER;
  const wSlots = x + w - xSlots;
  const t1 = bbox("slots_1.total");
  const yHead = t1[1] - 4;
  return (
    <g className="sheet-magic">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />

      {/* aptitud mágica: atributo sobre línea, rótulo debajo */}
      <path
        {...decorative}
        d={`M${ability[0]},${r2(ability[1] + ability[3])} H${r2(ability[0] + ability[2])}`}
        style={lineStroke(0.8)}
      />
      <Caption
        x={ability[0] + 0.5}
        y={ability[1] + ability[3] + 6.3}
        text={t(TEXT.spellcastingAbility)}
        size={5.8}
        weight={700}
        maxWidth={ability[2]}
      />
      {SPELLCASTING_BOXES.map(({ boxKey, caption }) => {
        const [bx, by, bw, bh] = bbox(boxKey);
        return (
          <g key={boxKey}>
            <Box x={bx - 1.5} y={by - 0.5} w={bw + 3} h={bh + 1} bevel={3} strokeWidth={1} opaque />
            <MultilineCaption
              x={bx + bw + 5}
              y={by + bh / 2 - 0.6}
              text={t(caption)}
              size={5}
              weight={600}
              maxWidth={MAGIC_DIVIDER - 4 - (bx + bw + 5)}
            />
          </g>
        );
      })}

      {/* espacios de conjuro */}
      <path {...decorative} d={`M${xSlots},${y + 3} V${y + h - 3}`} style={lineStroke(1)} />
      <path {...decorative} d={diamondPath(xSlots, y + h, 4, 4)} style={lineFill} />
      <Heading x={xSlots} y={y} w={wSlots} text={t(TEXT.spellSlots)} size={7.5} baseline={14} finial={false} />
      {[1, 4, 7].map((n) => {
        const total = bbox(`slots_${n}.total`);
        const diamond = bbox(`slots_${n}.expended_1`);
        return (
          <g key={n}>
            <Caption x={total[0] - 1.8} y={yHead} text={t(TEXT.level)} size={4.3} weight={600} anchor="end" maxWidth={16} />
            <Caption x={total[0] + total[2] / 2} y={yHead} text={t(TEXT.total)} size={4.3} weight={600} anchor="middle" />
            <Caption x={diamond[0]} y={yHead} text={t(TEXT.expended)} size={4.3} weight={600} />
          </g>
        );
      })}
      <g {...decorative}>
        <path d={`M${r2(xSlots + 6)},${r2(yHead - 9)} H${r2(x + w - 6)}`} style={softStroke(0.6)} />
      </g>
      {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => {
        const [tx, ty, , th] = bbox(`slots_${n}.total`);
        return (
          <g key={n}>
            <Caption x={tx - 1.8} y={ty + th / 2 + 2.2} text={String(n)} size={6} weight={700} anchor="end" />
            <path {...decorative} d={`M${tx},${ty + th} h15`} style={lineStroke(0.7)} />
          </g>
        );
      })}
    </g>
  );
}

function SpellsTable() {
  const locale = useSheetLocale();
  const [x, y, w, h] = TABLE_FRAME;
  const yHead = bbox("cantrips_and_spells.1.notes")[1] - 9;
  return (
    <g className="sheet-spells">
      <Box x={x} y={y} w={w} h={h} bevel={6} double />
      <Heading x={x} y={y} w={w} text={translate(TEXT.spells, locale)} size={7.5} baseline={12} />
      {SPELL_COLUMNS.map(({ cell, title: localized, centered }, i) => {
        const [cx, , cw] = bbox(`cantrips_and_spells.1.${cell}`);
        const next = SPELL_COLUMNS[i + 1];
        const nextX = next ? bbox(`cantrips_and_spells.1.${next.cell}`)[0] : x + w - 6;
        const title = translate(localized, locale);
        const lines = title.split("\n").length;
        return (
          <MultilineCaption
            key={cell}
            x={centered ? cx + cw / 2 : cx + 1}
            y={yHead - (lines - 1) * 4.9}
            text={title}
            size={4.3}
            weight={600}
            anchor={centered ? "middle" : "start"}
            maxWidth={centered ? cw + 3 : nextX - cx - 2.5}
          />
        );
      })}
      <g {...decorative}>
        <path d={`M${r2(x + 6)},${r2(yHead + 2.5)} H${r2(x + w - 6)}`} style={softStroke(0.6)} />
        <path d={diamondPath(x + 6, yHead + 2.5, 2, 2)} style={lineFill} />
        <path d={diamondPath(x + w - 6, yHead + 2.5, 2, 2)} style={lineFill} />
      </g>
    </g>
  );
}

export function SpellsDecoration() {
  return (
    <g className="sheet-page2-spells">
      <MagicBlock />
      <SpellsTable />
    </g>
  );
}

/* -------------------------------------------------------------- controles */

const SECTION_SET: ReadonlySet<string> = new Set(SPELL_SECTIONS);

export function renderSpells(field: Field, locale: Locale = DEFAULT_LOCALE): ReactNode | undefined {
  if (!SECTION_SET.has(field.section)) return undefined;
  const aria = accessibleName(field, locale);
  if (field.type === "checkbox") return <Marker field={field} ariaLabel={aria} shape="diamond" />;
  // Atributo de lanzamiento: lista cerrada. Modificador y ataque con signo, CD y espacios enteros, nivel 0–9 (T).
  if (field.section === "spellcasting") {
    return field.key === "spellcasting_ability"
      ? typedControl(field, aria, locale, { size: 8.5 }) ?? <TextField field={field} ariaLabel={aria} size={8.5} />
      : typedControl(field, aria, locale, { size: 12 }) ?? <TextField field={field} ariaLabel={aria} number size={12} />;
  }
  if (field.section === "spell_slots") {
    return typedControl(field, aria, locale, { size: 7.5 }) ?? <TextField field={field} ariaLabel={aria} number size={7.5} />;
  }
  if (field.key.endsWith(".level")) {
    return typedControl(field, aria, locale, { line: true, size: 7 }) ?? <TextField field={field} ariaLabel={aria} line number size={7} />;
  }
  // El nombre busca en el catálogo si quien monta la hoja pasó un `catalogPicker`.
  if (field.key.endsWith(".name")) return <SpellNameField field={field} ariaLabel={aria} size={6.5} />;
  return <TextField field={field} ariaLabel={aria} line size={6.5} />;
}
