"use client";

/**
 * La Forja en la página 1 (`docs/specs/forge.md`, «Hoja»): «Agregar de la forja» en la tabla de armas y el control
 * «Armadura» bajo la clase de armadura.
 *
 * La hoja no conoce las reglas: guarda la referencia (`extra.weapon_refs`, `extra.armor`) y, si el picker trae
 * `recompute`, le pide a quien monta la hoja el ataque de la fila o la CA, y aplica solo eso. Sin picker o en solo
 * lectura no hay botones: la armadura se muestra por su nombre (`extra.armor_name`).
 */
import { translate, type Localized } from "@repo/i18n";
import { useRef, useState } from "react";
import {
  ARMOR_KEY,
  ARMOR_NAME_KEY,
  WEAPON_REFS_KEY,
  withRef,
  type CatalogChoice,
  type CatalogInfo,
  type CatalogPicker,
} from "../catalog";
import { FIELDS } from "../generated/fields.gen";
import { PAGE_WIDTH, position, pt } from "../measurements";
import { asText, joinClasses } from "../primitives/controls-common";
import { useCatalogPicker, useField, useSheet, useSheetLocale, useSheetReadOnly } from "../state";
import type { Bbox, FieldValue, SheetValues } from "../types";
import { ADD_BUTTON, AddButton, CatalogPopover, useLatest, type SearchConfig } from "./catalog-fields";

const TEXT = {
  addWeapon: { es: "Agregar arma de la forja", en: "Add weapon from the forge", pt: "Adicionar arma da forja" },
  searchWeapon: { es: "Buscar arma", en: "Search weapons", pt: "Buscar arma" },
  createWeapon: { es: "+ Crear arma «{name}»", en: "+ Create weapon “{name}”", pt: "+ Criar arma «{name}»" },
  weaponsFull: { es: "La tabla de armas está llena", en: "The weapons table is full", pt: "A tabela de armas está cheia" },
  armor: { es: "Armadura", en: "Armor", pt: "Armadura" },
  armorIs: { es: "Armadura: {name}", en: "Armor: {name}", pt: "Armadura: {name}" },
  noArmor: { es: "Sin armadura", en: "No armor", pt: "Sem armadura" },
  chooseArmor: { es: "Armadura de la forja", en: "Armor from the forge", pt: "Armadura da forja" },
  searchArmor: { es: "Buscar armadura", en: "Search armor", pt: "Buscar armadura" },
  createArmor: { es: "+ Crear armadura «{name}»", en: "+ Create armor “{name}”", pt: "+ Criar armadura «{name}»" },
} as const satisfies Record<string, Localized>;

/**
 * Lo que calcula `recompute` con la hoja `values` (y lo que se acaba de elegir); `undefined` si el picker no lo trae
 * o si falla: entonces la hoja queda con lo que se escribió.
 */
async function recomputed(picker: CatalogPicker, values: SheetValues, chosen?: CatalogChoice): Promise<SheetValues | undefined> {
  if (!picker.recompute) return undefined;
  try {
    return await picker.recompute(values, chosen);
  } catch {
    return undefined;
  }
}

/** Recalcula la CA con `recompute` y escribe solo esa (al elegir armadura o tildar el escudo). */
export async function recomputeArmorClass(
  picker: CatalogPicker,
  values: SheetValues,
  setValue: (key: string, value: FieldValue) => void,
  chosen?: CatalogChoice,
): Promise<void> {
  const computed = await recomputed(picker, values, chosen);
  if (computed?.ac !== undefined) setValue("ac", computed.ac);
}

/* ------------------------------------------------------------ tabla de armas */

const WEAPON_ROW = /^weapons_and_cantrips\.(\d+)\.name$/;
/** Filas de la tabla de armas y trucos de daño (6). */
export const WEAPON_ROWS = FIELDS.filter((f) => WEAPON_ROW.test(f.key)).length;
const WEAPON_CELLS = ["name", "attack_bonus_dc", "damage_type", "notes"] as const;
/** Las columnas que calcula `recompute` al agregar un arma. */
const COMPUTED_CELLS = ["attack_bonus_dc", "damage_type", "notes"] as const;
const cell = (row: number, column: (typeof WEAPON_CELLS)[number]) => `weapons_and_cantrips.${row}.${column}`;
const filled = (values: SheetValues, key: string) => asText(values[key]).trim() !== "";

/** La primera fila sin nada escrito (ni nombre, ni ataque, ni daño, ni notas); `undefined` si no queda ninguna. */
export function firstEmptyWeaponRow(values: SheetValues): number | undefined {
  for (let row = 1; row <= WEAPON_ROWS; row++) {
    if (!WEAPON_CELLS.some((column) => filled(values, cell(row, column)))) return row;
  }
  return undefined;
}

const WEAPON_SEARCH: SearchConfig = {
  kind: "forge",
  label: TEXT.addWeapon,
  searchLabel: TEXT.searchWeapon,
  filter: { category: "weapon" },
  create: TEXT.createWeapon,
};

/** Esquina de arriba a la derecha del marco de la tabla de armas (`WEAPONS_FRAME` de `right-column.tsx`), en pt. */
const WEAPONS_CORNER = { right: 591.5 - 6, top: 168.5 } as const;
/** Ancho del panel de búsqueda de armas. */
const WEAPONS_PANEL = 190;

/**
 * «Agregar de la forja» de la tabla de armas: busca solo armas, llena la primera fila vacía con el nombre y anota la
 * referencia en `extra.weapon_refs`; con `recompute`, también el ataque, el daño y las notas de esa fila. Con las 6
 * filas ocupadas el botón queda deshabilitado. Sin picker o en solo lectura no hay botón.
 */
export function WeaponsForgeButton() {
  const picker = useCatalogPicker();
  const readOnly = useSheetReadOnly();
  if (!picker || readOnly) return null;
  return <WeaponsForge picker={picker} />;
}

function WeaponsForge({ picker }: { picker: CatalogPicker }) {
  const { values, setValue } = useSheet();
  const locale = useSheetLocale();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const full = firstEmptyWeaponRow(values) === undefined;
  const label = translate(TEXT.addWeapon, locale);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const choose = async (id: number, info: CatalogInfo, current: SheetValues) => {
    const row = firstEmptyWeaponRow(current);
    if (row === undefined) return;
    const changes: SheetValues = {
      [cell(row, "name")]: info.name,
      [WEAPON_REFS_KEY]: withRef(current[WEAPON_REFS_KEY], String(row), { forge: id }),
    };
    for (const [key, value] of Object.entries(changes)) setValue(key, value);
    const computed = await recomputed(picker, { ...current, ...changes }, { kind: "forge", id, info });
    if (!computed) return;
    // Las reglas leen las filas con nombre en orden y las vuelven a escribir sin huecos: la elegida queda después de
    // las que tienen nombre arriba de ella.
    let index = 1;
    for (let r = 1; r < row; r++) if (filled(current, cell(r, "name"))) index++;
    for (const column of COMPUTED_CELLS) setValue(cell(row, column), computed[cell(index, column)] ?? "");
  };

  return (
    <>
      <AddButton
        buttonRef={button}
        label={label}
        title={full ? translate(TEXT.weaponsFull, locale) : label}
        icon="forge"
        left={WEAPONS_CORNER.right - ADD_BUTTON}
        top={WEAPONS_CORNER.top}
        open={open && !full}
        disabled={full}
        onClick={() => setOpen((o) => !o)}
      />
      {open && !full && (
        <CatalogPopover
          picker={picker}
          config={WEAPON_SEARCH}
          anchor={button.current}
          style={{ right: pt(PAGE_WIDTH - WEAPONS_CORNER.right), top: pt(WEAPONS_CORNER.top + ADD_BUTTON + 1), width: pt(WEAPONS_PANEL) }}
          onChoose={(id, info, current) => void choose(id, info, current)}
          onClose={close}
        />
      )}
    </>
  );
}

/* ----------------------------------------------------------------- armadura */

/**
 * Lugar del control «Armadura», dentro del escudo de la CA: entre la caja del número (que termina en y 57) y el
 * rótulo «Escudo» (que empieza en y ≈ 64). No tapa ningún campo.
 */
const ARMOR_BOX: Bbox = [318, 57.6, 41, 5.6];
/** El panel de búsqueda de armaduras: debajo del control, centrado más o menos en el escudo. */
const ARMOR_PANEL = { left: 262, width: 170 } as const;

const ARMOR_SEARCH: SearchConfig = {
  kind: "forge",
  label: TEXT.chooseArmor,
  searchLabel: TEXT.searchArmor,
  filter: { category: "armor", sections: ["light", "medium", "heavy"] },
  create: TEXT.createArmor,
};

/**
 * El control «Armadura» bajo la CA. Con picker y hoja editable, un botón con el nombre de la armadura que abre el
 * buscador de armaduras ligeras, medias y pesadas de la Forja, con «Sin armadura»; elegir escribe `extra.armor` (y su
 * nombre) y recalcula la CA con `recompute`. Si no, solo el nombre (nada si no lleva armadura).
 */
export function ArmorControl() {
  const picker = useCatalogPicker();
  const readOnly = useSheetReadOnly();
  const locale = useSheetLocale();
  const [name] = useField(ARMOR_NAME_KEY);
  const text = asText(name).trim();
  if (picker && !readOnly) return <ArmorPicker picker={picker} name={text} />;
  if (!text) return null;
  const label = translate(TEXT.armorIs, locale).replace("{name}", text);
  return (
    <span className="sheet-armor" style={position(ARMOR_BOX)} title={label}>
      <span className="sheet-visually-hidden">{translate(TEXT.armor, locale)}: </span>
      {text}
    </span>
  );
}

function ArmorPicker({ picker, name }: { picker: CatalogPicker; name: string }) {
  const { values, setValue } = useSheet();
  const latest = useLatest(values);
  const locale = useSheetLocale();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const t = (text: Localized) => translate(text, locale);
  const label = t(TEXT.armorIs).replace("{name}", name || t(TEXT.noArmor).toLocaleLowerCase(locale));

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  /** Pone la armadura elegida (o ninguna) y recalcula la CA. */
  const wear = (current: SheetValues, chosen?: CatalogChoice) => {
    const changes: SheetValues = chosen
      ? { [ARMOR_KEY]: JSON.stringify({ forge: chosen.id }), [ARMOR_NAME_KEY]: chosen.info.name }
      : { [ARMOR_KEY]: "", [ARMOR_NAME_KEY]: "" };
    for (const [key, value] of Object.entries(changes)) setValue(key, value);
    void recomputeArmorClass(picker, { ...current, ...changes }, setValue, chosen);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={joinClasses("sheet-control sheet-armor", !name && "sheet-armor--empty")}
        style={position(ARMOR_BOX)}
        onClick={() => setOpen((o) => !o)}
      >
        {name || t(TEXT.armor)}
      </button>
      {open && (
        <CatalogPopover
          picker={picker}
          config={ARMOR_SEARCH}
          anchor={button.current}
          style={{ left: pt(ARMOR_PANEL.left), top: pt(ARMOR_BOX[1] + ARMOR_BOX[3] + 1), width: pt(ARMOR_PANEL.width) }}
          onChoose={(id, info, current) => wear(current, { kind: "forge", id, info })}
          onClose={close}
        >
          <button
            type="button"
            className="sheet-catalog-dialog__action"
            onClick={() => {
              wear(latest.current);
              close();
            }}
          >
            {t(TEXT.noArmor)}
          </button>
        </CatalogPopover>
      )}
    </>
  );
}
