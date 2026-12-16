"use client";

/**
 * Clase, nivel y subclase de la cabecera.
 *
 * - `ClassField`: el campo `class` muestra «Guerrero» o «Guerrero 3 / Mago 2» y no se escribe a mano: al hacer clic
 *   (o Enter, Espacio, ↓) abre un panel con una fila por clase (clase, nivel, subclase). Si la clase escrita no está
 *   en la lista, es una clase propia y se completan su dado de golpe, salvaciones y atributo de lanzamiento.
 *   Con «Listo» se escriben `class`, `level`, `subclass` y `extra.class_data` (JSON con los datos de las propias).
 * - `LevelField` y `SubclassField`: con una sola clase se editan en la hoja; en multiclase quedan de solo lectura
 *   (se editan en el panel de Clase).
 *
 * El panel usa su propio `SheetProvider` (claves `rows.<id>.*`) para reutilizar ComboField, NumberField y
 * SelectField; nada llega a la hoja hasta «Listo». Esc, «Cancelar» o un clic afuera lo cierran sin cambios.
 */
import { translate, type Locale, type Localized } from "@repo/i18n";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { pt } from "../../measurements";
import { ComboField } from "../../primitives/combo-field";
import { fontSize, joinClasses, positionStyle } from "../../primitives/controls-common";
import { NumberField } from "../../primitives/number-field";
import { SelectField } from "../../primitives/select-field";
import { TextField } from "../../primitives/text-field";
import { SheetProvider, useField, useFieldOptions, useSheet, useSheetLocale, useSheetOptions, useSheetReadOnly } from "../../state";
import type { Field, FieldOption, SheetValues } from "../../types";

/** Clave de la hoja con los datos de las clases propias (la misma que lee `@repo/rules`). */
export const CLASS_DATA_KEY = "extra.class_data";
/** Prefijo de las listas de subclases por clase en las opciones de la hoja: `subclass@Guerrero`. */
export const SUBCLASS_OPTIONS_PREFIX = "subclass@";
/** En la hoja, subclase vacía de una clase dentro de una multiclase. */
export const NO_SUBCLASS = "—";

const MAX_LEVEL = 20;
const MAX_SAVES = 2;
const ABILITIES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"] as const;
type Ability = (typeof ABILITIES)[number];
const HIT_DICE = ["6", "8", "10", "12"] as const;

const ABILITY_NAMES: Record<Ability, Localized> = {
  STR: { es: "Fuerza", en: "Strength", pt: "Força" },
  DEX: { es: "Destreza", en: "Dexterity", pt: "Destreza" },
  CON: { es: "Constitución", en: "Constitution", pt: "Constituição" },
  INT: { es: "Inteligencia", en: "Intelligence", pt: "Inteligência" },
  WIS: { es: "Sabiduría", en: "Wisdom", pt: "Sabedoria" },
  CHA: { es: "Carisma", en: "Charisma", pt: "Carisma" },
};

const TEXT = {
  dialog: { es: "Clases del personaje", en: "Character classes", pt: "Classes do personagem" },
  className: { es: "Clase", en: "Class", pt: "Classe" },
  level: { es: "Nivel", en: "Level", pt: "Nível" },
  subclass: { es: "Subclase", en: "Subclass", pt: "Subclasse" },
  showOptions: { es: "Ver opciones", en: "Show options", pt: "Ver opções" },
  add: { es: "Agregar clase", en: "Add class", pt: "Adicionar classe" },
  remove: { es: "Quitar", en: "Remove", pt: "Remover" },
  done: { es: "Listo", en: "Done", pt: "Pronto" },
  cancel: { es: "Cancelar", en: "Cancel", pt: "Cancelar" },
  homebrew: { es: "Clase propia", en: "Homebrew class", pt: "Classe própria" },
  hitDie: { es: "Dado de golpe", en: "Hit die", pt: "Dado de vida" },
  saves: { es: "Salvaciones (hasta 2)", en: "Saving throws (up to 2)", pt: "Salvaguardas (até 2)" },
  casting: { es: "Lanzamiento", en: "Spellcasting", pt: "Conjuração" },
  none: { es: "Ninguno", en: "None", pt: "Nenhum" },
  editInClass: { es: "Se edita en Clase", en: "Edit it in Class", pt: "Edite em Classe" },
  chooseClassFirst: { es: "Elegí una clase primero", en: "Choose a class first", pt: "Escolha uma classe primeiro" },
  errorName: { es: "Elegí o escribí una clase en cada fila.", en: "Choose or type a class in every row.", pt: "Escolha ou escreva uma classe em cada linha." },
  errorLevel: { es: "Cada nivel va de 1 a 20.", en: "Each level goes from 1 to 20.", pt: "Cada nível vai de 1 a 20." },
  errorTotal: {
    es: "La suma de niveles no puede pasar de 20 (ahora: {n}).",
    en: "Levels can't add up to more than 20 (now: {n}).",
    pt: "A soma dos níveis não pode passar de 20 (agora: {n}).",
  },
  errorSaves: {
    es: "Una clase propia tiene hasta 2 salvaciones.",
    en: "A homebrew class has up to 2 saving throws.",
    pt: "Uma classe própria tem até 2 salvaguardas.",
  },
} as const satisfies Record<string, Localized>;

/* ------------------------------------------------------- texto ↔ filas */

/** Una clase del personaje, como se edita en el panel. */
export interface ClassRow {
  name: string;
  level: number;
  subclass: string;
  /** Solo en las propias (fuera de la lista). */
  homebrew?: { hd: number; saves: Ability[]; cast?: Ability };
}

const WITH_LEVEL = /^(.*?)\s+(\d+)$/;
const splitSlash = (text: string) => text.split("/").map((p) => p.trim()).filter(Boolean);
/** Para comparar sin mayúsculas ni tildes. */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/**
 * Subclases de una clase (`subclass@<clase>`, sin importar mayúsculas ni tildes). Sin clase, o con una clase
 * homebrew que no tiene lista, no hay sugerencias: nunca se ofrecen las subclases de otras clases.
 */
function subclassesOf(options: ReturnType<typeof useSheetOptions>, className: string): string[] {
  const name = fold(className);
  if (!name) return [];
  const own = options[SUBCLASS_OPTIONS_PREFIX + className.trim()]
    ?? Object.entries(options).find(([k]) => k.startsWith(SUBCLASS_OPTIONS_PREFIX) && fold(k.slice(SUBCLASS_OPTIONS_PREFIX.length)) === name)?.[1];
  return (own ?? []).map((o) => (typeof o === "string" ? o : o.value));
}

type ClassData = Record<string, { hd?: unknown; saves?: unknown; cast?: unknown }>;

function readClassData(raw: string): ClassData {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as ClassData) : {};
  } catch {
    return {};
  }
}

const isAbility = (a: unknown): a is Ability => (ABILITIES as readonly unknown[]).includes(a);

/**
 * Filas a partir de lo que dice la hoja. «Guerrero» (con el nivel del campo `level`) o «Guerrero 3 / Mago 2»; las
 * subclases van en el mismo orden, con «—» para las vacías. Los datos de las propias salen de `extra.class_data`.
 */
export function readClassRows(values: SheetValues): ClassRow[] {
  const text = (k: string) => (typeof values[k] === "string" ? (values[k] as string) : "");
  const parts = splitSlash(text("class"));
  const single = parts.length <= 1;
  const subclasses = single ? [text("subclass").trim()] : text("subclass").split("/").map((s) => s.trim());
  const data = readClassData(text(CLASS_DATA_KEY));
  return parts.map((part, i) => {
    const m = WITH_LEVEL.exec(part);
    const name = m ? m[1]! : part;
    const level = Number(m?.[2] ?? (single ? text("level") : "1")) || 1;
    const sub = subclasses[i] ?? "";
    const own = data[name];
    return {
      name,
      level,
      subclass: sub === NO_SUBCLASS ? "" : sub,
      ...(own
        ? {
          homebrew: {
            hd: Number(own.hd) || 8,
            saves: Array.isArray(own.saves) ? own.saves.filter(isAbility) : [],
            ...(isAbility(own.cast) ? { cast: own.cast } : {}),
          },
        }
        : {}),
    };
  });
}

/** Lo que se escribe en la hoja para estas filas. */
export function classRowsToValues(rows: readonly ClassRow[]): Record<string, string> {
  const single = rows.length === 1;
  const homebrew = rows.filter((r) => r.homebrew);
  return {
    class: single ? rows[0]!.name : rows.map((r) => `${r.name} ${r.level}`).join(" / "),
    level: rows.length ? String(rows.reduce((s, r) => s + r.level, 0)) : "",
    subclass: single || !rows.some((r) => r.subclass)
      ? (rows[0]?.subclass ?? "")
      : rows.map((r) => r.subclass || NO_SUBCLASS).join(" / "),
    [CLASS_DATA_KEY]: homebrew.length
      ? JSON.stringify(Object.fromEntries(homebrew.map((r) => [r.name, {
        hd: r.homebrew!.hd, saves: r.homebrew!.saves, ...(r.homebrew!.cast ? { cast: r.homebrew!.cast } : {}),
      }])))
      : "",
  };
}

/* ------------------------------------------------- campos del panel */

/** Campo sintético para las primitivas del panel: sin `data-pdf-id` (no es del PDF) ni posición. */
const panelField = (key: string, label: string): Field => ({
  key, label, type: "text", multiline: false, pdfId: "", bbox: [0, 0, 0, 12], page: 1, section: "class_editor",
});

const rowKey = (id: number, part: string) => `rows.${id}.${part}`;

/** Valores iniciales del panel. */
function panelValues(rows: readonly ClassRow[]): SheetValues {
  const v: SheetValues = {};
  // Sin clases, el panel abre con una fila vacía que arranca en nivel 1, como las que se agregan con «Agregar clase».
  const initial: readonly ClassRow[] = rows.length ? rows : [{ name: "", level: 1, subclass: "" }];
  initial.forEach((r, id) => {
    v[rowKey(id, "name")] = r.name;
    v[rowKey(id, "level")] = String(r.level);
    v[rowKey(id, "subclass")] = r.subclass;
    v[rowKey(id, "hd")] = String(r.homebrew?.hd ?? 8);
    v[rowKey(id, "cast")] = r.homebrew?.cast ?? "";
    for (const a of r.homebrew?.saves ?? []) v[rowKey(id, `save.${a}`)] = true;
  });
  return v;
}

/** Filas a partir de los valores del panel; `isListed` dice si un nombre es de la lista (y no propia). */
function panelRows(values: SheetValues, ids: readonly number[], isListed: (name: string) => boolean): ClassRow[] {
  const s = (k: string) => (typeof values[k] === "string" ? (values[k] as string).trim() : "");
  return ids.map((id) => {
    const name = s(rowKey(id, "name"));
    const row: ClassRow = { name, level: Number(s(rowKey(id, "level"))) || 0, subclass: s(rowKey(id, "subclass")) };
    if (name && !isListed(name)) {
      const cast = s(rowKey(id, "cast"));
      row.homebrew = {
        hd: Number(s(rowKey(id, "hd"))) || 8,
        saves: ABILITIES.filter((a) => values[rowKey(id, `save.${a}`)] === true),
        ...(isAbility(cast) ? { cast } : {}),
      };
    }
    return row;
  });
}

/** Errores (en el idioma de la hoja) que impiden aplicar las filas. */
export function classRowErrors(rows: readonly ClassRow[], locale: Locale): string[] {
  const errors: string[] = [];
  if (!rows.length || rows.some((r) => !r.name)) errors.push(translate(TEXT.errorName, locale));
  if (rows.some((r) => r.level < 1 || r.level > MAX_LEVEL)) errors.push(translate(TEXT.errorLevel, locale));
  const total = rows.reduce((s, r) => s + r.level, 0);
  if (total > MAX_LEVEL) errors.push(translate(TEXT.errorTotal, locale).replace("{n}", String(total)));
  if (rows.some((r) => (r.homebrew?.saves.length ?? 0) > MAX_SAVES)) errors.push(translate(TEXT.errorSaves, locale));
  return errors;
}

/* ---------------------------------------------------------------- panel */

function SaveCheckbox({ id, ability }: { id: number; ability: Ability }) {
  const [value, setValue] = useField(rowKey(id, `save.${ability}`));
  const locale = useSheetLocale();
  return (
    <label className="sheet-class-dialog__check">
      <input type="checkbox" checked={value === true} onChange={() => setValue(value !== true)} />
      {translate(ABILITY_NAMES[ability], locale)}
    </label>
  );
}

function ClassRowEditor({
  id,
  classOptions,
  subclassOptions,
  isListed,
  onRemove,
  canRemove,
  autoFocus,
}: {
  id: number;
  classOptions: readonly string[];
  subclassOptions: (className: string) => readonly string[];
  isListed: (name: string) => boolean;
  onRemove: () => void;
  canRemove: boolean;
  autoFocus: boolean;
}) {
  const locale = useSheetLocale();
  const t = (text: Localized) => translate(text, locale);
  const [name] = useField(rowKey(id, "name"));
  const className = typeof name === "string" ? name.trim() : "";
  const homebrew = className !== "" && !isListed(className);
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (autoFocus) first.current?.querySelector("input")?.focus();
  }, [autoFocus]);
  const hitDice: FieldOption[] = HIT_DICE.map((d) => ({ value: d, label: `d${d}` }));
  const abilities: FieldOption[] = ABILITIES.map((a) => ({ value: a, label: t(ABILITY_NAMES[a]) }));

  return (
    <li className="sheet-class-dialog__row">
      <div ref={first}>
        <ComboField
          field={panelField(rowKey(id, "name"), t(TEXT.className))}
          options={classOptions}
          positioned={false}
          line
          size={8}
          toggleLabel={t(TEXT.showOptions)}
        />
      </div>
      <NumberField
        field={panelField(rowKey(id, "level"), t(TEXT.level))}
        format={{ kind: "int", min: 1, max: MAX_LEVEL }}
        positioned={false}
        line
        size={8}
      />
      <ComboField
        field={panelField(rowKey(id, "subclass"), t(TEXT.subclass))}
        options={subclassOptions(className)}
        positioned={false}
        line
        size={8}
        toggleLabel={t(TEXT.showOptions)}
      />
      <button
        type="button"
        className="sheet-class-dialog__remove"
        aria-label={`${t(TEXT.remove)} ${className}`.trim()}
        title={t(TEXT.remove)}
        disabled={!canRemove}
        onClick={onRemove}
      >
        ×
      </button>
      {homebrew && (
        <fieldset className="sheet-class-dialog__homebrew">
          <legend>
            {t(TEXT.homebrew)}: «{className}»
          </legend>
          <label className="sheet-class-dialog__labeled">
            <span>{t(TEXT.hitDie)}</span>
            <SelectField
              field={panelField(rowKey(id, "hd"), t(TEXT.hitDie))}
              options={hitDice}
              emptyLabel="d8"
              positioned={false}
              line
              size={8}
            />
          </label>
          <label className="sheet-class-dialog__labeled">
            <span>{t(TEXT.casting)}</span>
            <SelectField
              field={panelField(rowKey(id, "cast"), t(TEXT.casting))}
              options={abilities}
              emptyLabel={t(TEXT.none)}
              positioned={false}
              line
              size={8}
            />
          </label>
          <div className="sheet-class-dialog__saves" role="group" aria-label={t(TEXT.saves)}>
            <span>{t(TEXT.saves)}</span>
            {ABILITIES.map((a) => (
              <SaveCheckbox key={a} id={id} ability={a} />
            ))}
          </div>
        </fieldset>
      )}
    </li>
  );
}

function ClassDialog({
  initialCount,
  classOptions,
  subclassOptions,
  onApply,
  onCancel,
  anchor,
}: {
  initialCount: number;
  classOptions: readonly string[];
  subclassOptions: (className: string) => readonly string[];
  onApply: (rows: ClassRow[]) => void;
  onCancel: () => void;
  /** El campo Clase: va la ref, no el nodo, porque se lee al hacer clic y no durante el render. */
  anchor: RefObject<HTMLElement | null>;
}) {
  const { values, setValue } = useSheet();
  const locale = useSheetLocale();
  const t = (text: Localized) => translate(text, locale);
  const titleId = useId();
  const [ids, setIds] = useState(() => Array.from({ length: Math.max(1, initialCount) }, (_, i) => i));
  const nextId = useRef(Math.max(1, initialCount));
  const [focusId, setFocusId] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);

  const listed = new Set(classOptions.map(fold));
  const isListed = (name: string) => listed.has(fold(name));
  const rows = panelRows(values, ids, isListed);
  const errors = classRowErrors(rows, locale);

  // Un clic fuera del panel (y fuera del campo Clase) cancela.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dialog.current?.contains(target) || anchor.current?.contains(target)) return;
      onCancel();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [anchor, onCancel]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // La lista de un combobox abierta usa Esc para cerrarse (y lo marca como manejado).
    if (e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <div ref={dialog} role="dialog" aria-modal="false" aria-labelledby={titleId} className="sheet-class-dialog" onKeyDown={onKeyDown}>
      <p id={titleId} className="sheet-class-dialog__title">
        {t(TEXT.dialog)}
      </p>
      <div className="sheet-class-dialog__head" aria-hidden>
        <span>{t(TEXT.className)}</span>
        <span>{t(TEXT.level)}</span>
        <span>{t(TEXT.subclass)}</span>
      </div>
      <ul className="sheet-class-dialog__rows">
        {ids.map((id) => (
          <ClassRowEditor
            key={id}
            id={id}
            classOptions={classOptions}
            subclassOptions={subclassOptions}
            isListed={isListed}
            canRemove={ids.length > 1}
            autoFocus={id === focusId}
            onRemove={() => setIds((list) => list.filter((x) => x !== id))}
          />
        ))}
      </ul>
      {errors.length > 0 && (
        <ul className="sheet-class-dialog__errors" role="alert">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="sheet-class-dialog__actions">
        <button
          type="button"
          className="sheet-class-dialog__button"
          onClick={() => {
            const id = nextId.current++;
            // Una clase nueva arranca en nivel 1 (como en la hoja) y, si es propia, con d8.
            setValue(rowKey(id, "level"), "1");
            setValue(rowKey(id, "hd"), "8");
            setIds((list) => [...list, id]);
            setFocusId(id);
          }}
        >
          + {t(TEXT.add)}
        </button>
        <span className="sheet-class-dialog__spacer" />
        <button type="button" className="sheet-class-dialog__button" onClick={onCancel}>
          {t(TEXT.cancel)}
        </button>
        <button
          type="button"
          className="sheet-class-dialog__button sheet-class-dialog__button--primary"
          disabled={errors.length > 0}
          onClick={() => onApply(rows)}
        >
          {t(TEXT.done)}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------- campos de la hoja */

export function ClassField({ field, ariaLabel, size = 8.5 }: { field: Field; ariaLabel?: string; size?: number }) {
  const { values, setValue } = useSheet();
  const locale = useSheetLocale();
  const readOnly = useSheetReadOnly();
  const options = useSheetOptions();
  const classOptions = useFieldOptions("class");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const text = typeof values[field.key] === "string" ? (values[field.key] as string) : "";

  const subclassOptions = (className: string) => subclassesOf(options, className);

  const close = () => {
    setOpen(false);
    input.current?.focus();
  };
  const apply = (rows: ClassRow[]) => {
    for (const [key, value] of Object.entries(classRowsToValues(rows))) setValue(key, value);
    close();
  };
  const show = () => {
    if (!readOnly) setOpen(true);
  };
  const rows = open ? readClassRows(values) : [];
  const [x, y, , h] = field.bbox;

  return (
    <>
      <input
        ref={input}
        type="text"
        name={field.key}
        data-pdf-id={field.pdfId}
        aria-label={ariaLabel ?? field.label}
        aria-haspopup={readOnly ? undefined : "dialog"}
        aria-expanded={readOnly ? undefined : open}
        value={text}
        readOnly
        onClick={show}
        onKeyDown={(e) => {
          if (["Enter", " ", "ArrowDown"].includes(e.key)) {
            e.preventDefault();
            show();
          }
        }}
        autoComplete="off"
        className={joinClasses("sheet-control", "sheet-field", !readOnly && "sheet-class-field")}
        style={{ ...positionStyle(field, true), fontSize: fontSize(size) }}
      />
      {open && (
        <div className="sheet-class-popover" style={{ left: pt(x), top: pt(y + h + 2) }}>
          <SheetProvider initial={panelValues(rows)} locale={locale}>
            <ClassDialog
              initialCount={rows.length}
              classOptions={classOptions}
              subclassOptions={subclassOptions}
              onApply={apply}
              onCancel={close}
              anchor={input}
            />
          </SheetProvider>
        </div>
      )}
    </>
  );
}

/** Hay más de una clase («Guerrero 3 / Mago 2»): nivel y subclase se editan en el panel de Clase. */
function useMulticlass(): boolean {
  const [value] = useField("class");
  return typeof value === "string" && splitSlash(value).length > 1;
}

export function LevelField({ field, ariaLabel, size }: { field: Field; ariaLabel?: string; size?: number }) {
  const multi = useMulticlass();
  const locale = useSheetLocale();
  return (
    <NumberField
      field={field}
      ariaLabel={ariaLabel}
      format={{ kind: "int", min: 1, max: MAX_LEVEL }}
      size={size}
      readOnly={multi}
      title={multi ? translate(TEXT.editInClass, locale) : undefined}
    />
  );
}

export function SubclassField({ field, ariaLabel, size = 8.5 }: { field: Field; ariaLabel?: string; size?: number }) {
  const multi = useMulticlass();
  const locale = useSheetLocale();
  const options = useSheetOptions();
  const [classValue] = useField("class");
  if (multi) {
    return (
      <TextField field={field} ariaLabel={ariaLabel} size={size} readOnly title={translate(TEXT.editInClass, locale)} />
    );
  }
  const className = typeof classValue === "string" ? classValue.trim() : "";
  // Sin clase no hay subclase: el campo queda cerrado hasta que se elija una.
  if (!className) {
    return (
      <TextField field={field} ariaLabel={ariaLabel} size={size} readOnly title={translate(TEXT.chooseClassFirst, locale)} />
    );
  }
  const subclasses = subclassesOf(options, className);
  return (
    <ComboField
      field={field}
      ariaLabel={ariaLabel}
      options={subclasses}
      size={size}
      toggleLabel={translate(TEXT.showOptions, locale)}
    />
  );
}

/** Texto «Se edita en Clase» (para tests y tooltips). */
export const EDIT_IN_CLASS = TEXT.editInClass;
