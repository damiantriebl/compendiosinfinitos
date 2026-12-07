"use client";

/**
 * Campos que buscan en el catálogo (`docs/specs/user-cards.md`, `docs/specs/herbarium.md`): el nombre de cada
 * conjuro de la página 2, el botón «Agregar dote» junto a las dotes de la página 1 y «Agregar del herbolario» en el
 * equipo de la página 2. Buscan en la SRD y en las tarjetas del usuario con el
 * `CatalogPicker` que pasa quien monta la hoja; al final de la lista siempre está «+ Crear …» con lo escrito.
 *
 * Elegir un resultado llena la fila (o agrega la línea de la dote o del equipo) y anota a qué id apunta en
 * `extra.spell_refs`, `extra.feat_refs` o `extra.gear_refs`. Escribir a mano sigue funcionando: sin referencia, al guardar es homebrew en línea.
 */
import { translate, type Locale, type Localized } from "@repo/i18n";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import {
  FEAT_REFS_KEY,
  GEAR_REFS_KEY,
  SPELL_REFS_KEY,
  appendFeatLine,
  appendGearItem,
  asSpellInfo,
  orderHits,
  readRef,
  spellRowValues,
  withRef,
  type CatalogHit,
  type CatalogInfo,
  type CatalogKind,
  type CatalogPicker,
  type CatalogViewer,
} from "../catalog";
import { PAGE_HEIGHT, PAGE_WIDTH, pt } from "../measurements";
import { asText, fontSize, joinClasses, positionStyle } from "../primitives/controls-common";
import { TextArea } from "../primitives/text-area";
import { TextField } from "../primitives/text-field";
import { useCatalogPicker, useCatalogViewer, useField, useSheet, useSheetLocale, useSheetReadOnly } from "../state";
import type { Field, SheetValues } from "../types";

/** Espera entre teclas antes de buscar. */
const SEARCH_DELAY_MS = 200;

const TEXT = {
  createSpell: { es: "+ Crear conjuro «{name}»", en: "+ Create spell “{name}”", pt: "+ Criar magia «{name}»" },
  createFeat: { es: "+ Crear dote «{name}»", en: "+ Create feat “{name}”", pt: "+ Criar talento «{name}»" },
  addFeat: { es: "Agregar dote", en: "Add feat", pt: "Adicionar talento" },
  searchFeat: { es: "Buscar dote", en: "Search feats", pt: "Buscar talento" },
  createHerb: { es: "+ Crear entrada «{name}»", en: "+ Create entry “{name}”", pt: "+ Criar entrada «{name}»" },
  addHerb: { es: "Agregar del herbolario", en: "Add from the herbarium", pt: "Adicionar do herbário" },
  searchHerb: { es: "Buscar en el herbolario", en: "Search the herbarium", pt: "Buscar no herbário" },
  mine: { es: "Mi tarjeta", en: "My card", pt: "Minha carta" },
  cantrip: { es: "Truco", en: "Cantrip", pt: "Truque" },
  level: { es: "Nivel {n}", en: "Level {n}", pt: "Nível {n}" },
  viewSpell: { es: "Ver «{name}»", en: "View “{name}”", pt: "Ver «{name}»" },
} as const satisfies Record<string, Localized>;

const FEAT_CATEGORIES: Record<string, Localized> = {
  origin: { es: "Origen", en: "Origin", pt: "Origem" },
  general: { es: "General", en: "General", pt: "Geral" },
  fighting_style: { es: "Estilo de combate", en: "Fighting style", pt: "Estilo de luta" },
  epic_boon: { es: "Don épico", en: "Epic boon", pt: "Dádiva épica" },
};

const HERB_CATEGORIES: Record<string, Localized> = {
  poison: { es: "Veneno", en: "Poison", pt: "Veneno" },
  potion: { es: "Poción", en: "Potion", pt: "Poção" },
  ointment: { es: "Ungüento", en: "Ointment", pt: "Unguento" },
  herb: { es: "Hierba", en: "Herb", pt: "Erva" },
  root: { es: "Raíz", en: "Root", pt: "Raiz" },
  plasm: { es: "Plasma", en: "Plasm", pt: "Plasma" },
};

const CREATE_TEXT: Record<CatalogKind, Localized> = { spell: TEXT.createSpell, feat: TEXT.createFeat, herb: TEXT.createHerb };

/** Una opción de la lista: un resultado, o crear una tarjeta con lo escrito. */
type Entry = { hit: CatalogHit } | { create: string };

/** El valor del último render, para leerlo después de un `await` (los valores de la hoja pueden haber cambiado). */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Estado del combobox de búsqueda (patrón de ARIA, como `ComboField`). La lista se abre cuando llega la respuesta,
 * con los resultados (mis tarjetas primero) y «+ Crear» al final. Una búsqueda que falla deja solo «+ Crear».
 */
function useCatalogCombobox(
  kind: CatalogKind,
  picker: CatalogPicker,
  onChoose: (id: number, info: CatalogInfo) => void,
) {
  const [results, setResults] = useState<{ query: string; hits: CatalogHit[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ticket = useRef(0);
  const chosen = useLatest(onChoose);
  const listId = useId();

  useEffect(() => () => clearTimeout(timer.current), []);

  const entries: Entry[] = results ? [...results.hits.map((hit) => ({ hit })), { create: results.query }] : [];
  const expanded = open && entries.length > 0;

  /** Corta lo que esté pendiente: un temporizador o una respuesta en camino. */
  const cancel = () => {
    clearTimeout(timer.current);
    ticket.current++;
  };
  const close = () => {
    cancel();
    setOpen(false);
    setActive(-1);
  };

  const search = (text: string, delay: number, activeOnOpen = -1) => {
    cancel();
    const query = text.trim();
    if (!query) {
      setResults(null);
      setOpen(false);
      return;
    }
    const mine = ticket.current;
    timer.current = setTimeout(() => {
      picker
        .search(kind, query)
        // Sin resultados igual se puede crear: el error de red no corta la carga de la hoja.
        .catch((): CatalogHit[] => [])
        .then((hits) => {
          if (mine !== ticket.current) return;
          setResults({ query, hits: orderHits(hits) });
          setActive(activeOnOpen);
          setOpen(true);
        });
    }, delay);
  };

  const choose = async (entry: Entry) => {
    close();
    setResults(null);
    try {
      if ("hit" in entry) {
        const info = await picker.pick(kind, entry.hit.id);
        if (info) chosen.current(entry.hit.id, info);
      } else {
        const made = await picker.create(kind, entry.create);
        if (made) chosen.current(made.id, made.info);
      }
    } catch {
      // El picker avisa sus errores; la fila queda como estaba escrita.
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, text: string) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (expanded) {
        const step = e.key === "ArrowDown" ? 1 : -1;
        setActive((i) => (i + step + entries.length) % entries.length);
      } else if (results && results.query === text.trim()) {
        setActive(0);
        setOpen(true);
      } else {
        search(text, 0, 0);
      }
    } else if (e.key === "Enter" && expanded && active >= 0) {
      e.preventDefault();
      void choose(entries[active]!);
    } else if (e.key === "Escape" && open) {
      // Marcado como manejado: el panel de dotes no se cierra con el mismo Esc.
      e.preventDefault();
      close();
    }
  };

  const inputProps = {
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-expanded": expanded,
    "aria-controls": listId,
    "aria-activedescendant": expanded && active >= 0 ? `${listId}-${active}` : undefined,
    autoComplete: "off",
  } as const;

  return { entries, expanded, active, setActive, listId, search, choose, close, onKeyDown, inputProps };
}

function hitDetail(hit: CatalogHit, kind: CatalogKind, locale: Locale): string {
  const t = (text: Localized) => translate(text, locale);
  const categories = kind === "herb" ? HERB_CATEGORIES : FEAT_CATEGORIES;
  const detail =
    hit.level !== undefined
      ? hit.level === 0
        ? t(TEXT.cantrip)
        : t(TEXT.level).replace("{n}", String(hit.level))
      : hit.category && categories[hit.category]
        ? t(categories[hit.category]!)
        : "";
  return [detail, hit.mine ? t(TEXT.mine) : "SRD"].filter(Boolean).join(" · ");
}

function CatalogList({
  combo,
  kind,
  label,
}: {
  combo: ReturnType<typeof useCatalogCombobox>;
  kind: CatalogKind;
  label: string;
}) {
  const locale = useSheetLocale();
  const createText = translate(CREATE_TEXT[kind], locale);
  return (
    <ul id={combo.listId} role="listbox" aria-label={label} className="sheet-combo__list sheet-catalog__list" hidden={!combo.expanded}>
      {combo.entries.map((entry, i) => {
        let content: ReactNode;
        if ("hit" in entry) {
          content = (
            <>
              {entry.hit.name} <span className="sheet-catalog__detail">{hitDetail(entry.hit, kind, locale)}</span>
            </>
          );
        } else {
          content = createText.replace("{name}", entry.create);
        }
        return (
          <li
            key={"hit" in entry ? entry.hit.id : "create"}
            id={`${combo.listId}-${i}`}
            role="option"
            aria-selected={i === combo.active}
            className={joinClasses("sheet-combo__option", "create" in entry && "sheet-catalog__create")}
            // Sin robar el foco: así el input no se cierra con `blur` antes del clic.
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => combo.setActive(i)}
            onClick={() => void combo.choose(entry)}
          >
            {content}
          </li>
        );
      })}
    </ul>
  );
}

/* --------------------------------------------------------------- conjuros */

const SPELL_ROW = /^cantrips_and_spells\.(\d+)\.name$/;

/** Alto máximo de la lista, en pt (el `max-height` de `.sheet-combo__list`), más el margen hasta el input. */
const LIST_HEIGHT = 112;

/** Lado del botón «Ver», en pt de la hoja. */
const VIEW_BUTTON = 8;

/**
 * Nombre de un conjuro (`cantrips_and_spells.N.name`). Con picker y hoja editable, escribir busca; elegir llena la
 * fila entera (nivel, tiempo, alcance, C/R/M y duración en notas) y recuerda el id. Si no, es un `TextField`.
 *
 * Con un `catalogViewer`, la fila que apunta a un conjuro del catálogo suma «Ver» al final, también en solo lectura.
 * El clic en el nombre sigue siendo para escribir.
 */
export function SpellNameField({ field, ariaLabel, size = 6.5 }: { field: Field; ariaLabel?: string; size?: number }) {
  const picker = useCatalogPicker();
  const viewer = useCatalogViewer();
  const readOnly = useSheetReadOnly();
  const [name] = useField(field.key);
  const [refs] = useField(SPELL_REFS_KEY);
  const row = Number(SPELL_ROW.exec(field.key)?.[1]);
  const text = asText(name).trim();
  const spellId = viewer && row && text ? viewer.spellId(text, readRef(refs, String(row))) : undefined;
  // El nombre no pasa por debajo del botón.
  const reserve: CSSProperties | undefined = spellId === undefined ? undefined : { paddingRight: pt(VIEW_BUTTON + 1.5) };
  const input =
    !picker || readOnly || !row ? (
      <TextField field={field} ariaLabel={ariaLabel} line size={size} style={reserve} />
    ) : (
      <SpellSearch field={field} ariaLabel={ariaLabel} size={size} row={row} picker={picker} inputStyle={reserve} />
    );
  if (!viewer || spellId === undefined) return input;
  return (
    <>
      {input}
      <SpellViewButton field={field} name={text} spellId={spellId} viewer={viewer} />
    </>
  );
}

/** «Ver»: un librito al final del nombre, que abre la tarjeta completa. */
function SpellViewButton({ field, name, spellId, viewer }: { field: Field; name: string; spellId: number; viewer: CatalogViewer }) {
  const locale = useSheetLocale();
  const label = translate(TEXT.viewSpell, locale).replace("{name}", name);
  const [x, y, w, h] = field.bbox;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      className="sheet-control sheet-combo__button sheet-catalog__view"
      style={{
        position: "absolute",
        left: pt(x + w - VIEW_BUTTON - 0.5),
        top: pt(y + (h - VIEW_BUTTON) / 2),
        width: pt(VIEW_BUTTON),
        height: pt(VIEW_BUTTON),
      }}
      onClick={() => viewer.open("spell", spellId)}
    />
  );
}

function SpellSearch({
  field,
  ariaLabel,
  size,
  row,
  picker,
  inputStyle,
}: {
  field: Field;
  ariaLabel?: string;
  size: number;
  row: number;
  picker: CatalogPicker;
  /** Estilo extra del input (el lugar del botón «Ver»). */
  inputStyle?: CSSProperties;
}) {
  const { values, setValue } = useSheet();
  const locale = useSheetLocale();
  const latest = useLatest(values);
  const text = asText(values[field.key]);
  const label = ariaLabel ?? field.label;
  // La página corta lo que se sale (`overflow: hidden`): en las últimas filas la lista abre hacia arriba.
  const [, y, , h] = field.bbox;
  const up = y + h + LIST_HEIGHT > PAGE_HEIGHT;

  const combo = useCatalogCombobox("spell", picker, (id, info) => {
    for (const [key, value] of Object.entries(spellRowValues(row, asSpellInfo(info), locale))) setValue(key, value);
    setValue(SPELL_REFS_KEY, withRef(latest.current[SPELL_REFS_KEY], String(row), id));
  });

  return (
    <div
      className={joinClasses("sheet-combo", "sheet-catalog", combo.expanded && "sheet-combo--open")}
      data-up={up || undefined}
      style={positionStyle(field, true)}
    >
      <input
        type="text"
        name={field.key}
        data-pdf-id={field.pdfId || undefined}
        aria-label={label}
        {...combo.inputProps}
        value={text}
        onChange={(e) => {
          setValue(field.key, e.target.value);
          combo.search(e.target.value, SEARCH_DELAY_MS);
        }}
        onKeyDown={(e) => combo.onKeyDown(e, text)}
        onBlur={combo.close}
        spellCheck
        className="sheet-control sheet-field sheet-field--line sheet-combo__input"
        style={{ fontSize: fontSize(size), ...inputStyle }}
      />
      <CatalogList combo={combo} kind="spell" label={label} />
    </div>
  );
}

/* ------------------------------------------- dotes y equipo: «Agregar …» */

/** Qué busca el botón de un área de texto y cómo cambia la hoja al elegir. */
interface AddConfig {
  kind: CatalogKind;
  label: Localized;
  searchLabel: Localized;
  /** Los valores a escribir: la línea nueva y la referencia. */
  apply(values: SheetValues, field: Field, id: number, info: CatalogInfo): SheetValues;
}

const ADD_FEAT: AddConfig = {
  kind: "feat",
  label: TEXT.addFeat,
  searchLabel: TEXT.searchFeat,
  apply: (values, field, id, info) => ({
    [field.key]: appendFeatLine(asText(values[field.key]), info),
    [FEAT_REFS_KEY]: withRef(values[FEAT_REFS_KEY], info.name, id),
  }),
};

const ADD_HERB: AddConfig = {
  kind: "herb",
  label: TEXT.addHerb,
  searchLabel: TEXT.searchHerb,
  apply: (values, field, id, info) => ({
    [field.key]: appendGearItem(asText(values[field.key]), info.name),
    [GEAR_REFS_KEY]: withRef(values[GEAR_REFS_KEY], info.name, id),
  }),
};

/**
 * Un área de texto con, si hay picker y la hoja es editable, un botón en la esquina que abre un panel de búsqueda.
 * Elegir agrega la línea al final y recuerda el id por nombre.
 */
function CatalogArea({ field, ariaLabel, size, config }: { field: Field; ariaLabel?: string; size: number; config: AddConfig }) {
  const picker = useCatalogPicker();
  const readOnly = useSheetReadOnly();
  const area = <TextArea field={field} ariaLabel={ariaLabel} size={size} />;
  if (!picker || readOnly) return area;
  return (
    <>
      {area}
      <AddFromCatalog field={field} picker={picker} config={config} />
    </>
  );
}

/** Las dotes: el botón «Agregar dote» agrega la línea «Nombre: descripción». */
export function FeatsField({ field, ariaLabel, size = 7 }: { field: Field; ariaLabel?: string; size?: number }) {
  return <CatalogArea field={field} ariaLabel={ariaLabel} size={size} config={ADD_FEAT} />;
}

/** El equipo: «Agregar del herbolario» suma el nombre al final, separado por «, ». */
export function EquipmentField({ field, ariaLabel, size = 7 }: { field: Field; ariaLabel?: string; size?: number }) {
  return <CatalogArea field={field} ariaLabel={ariaLabel} size={size} config={ADD_HERB} />;
}

/** Lado del botón «Agregar …», en pt de la hoja. */
const ADD_BUTTON = 9;

function AddFromCatalog({ field, picker, config }: { field: Field; picker: CatalogPicker; config: AddConfig }) {
  const locale = useSheetLocale();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const label = translate(config.label, locale);
  const [x, y, w, h] = field.bbox;
  // La página corta lo que se sale: en la mitad de abajo el panel abre hacia arriba; si no, debajo del área.
  const up = y + h / 2 > PAGE_HEIGHT / 2;
  const place: CSSProperties = up ? { bottom: pt(PAGE_HEIGHT - y + 1) } : { top: pt(y + h + 1) };

  const close = () => {
    setOpen(false);
    button.current?.focus();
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
        className="sheet-control sheet-combo__button sheet-combo__add sheet-catalog__add"
        style={{ position: "absolute", left: pt(x + w - ADD_BUTTON - 1), top: pt(y + 1), width: pt(ADD_BUTTON), height: pt(ADD_BUTTON) }}
        onClick={() => setOpen((o) => !o)}
      />
      {open && (
        // Alineado al borde derecho del área.
        <div className="sheet-catalog-popover" style={{ right: pt(PAGE_WIDTH - x - w), width: pt(w), ...place }}>
          <CatalogDialog field={field} picker={picker} config={config} label={label} anchor={button.current} onClose={close} />
        </div>
      )}
    </>
  );
}

function CatalogDialog({
  field,
  picker,
  config,
  label,
  anchor,
  onClose,
}: {
  field: Field;
  picker: CatalogPicker;
  config: AddConfig;
  label: string;
  anchor: HTMLElement | null;
  onClose: () => void;
}) {
  const { values, setValue } = useSheet();
  const locale = useSheetLocale();
  const latest = useLatest(values);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const searchLabel = translate(config.searchLabel, locale);

  const combo = useCatalogCombobox(config.kind, picker, (id, info) => {
    for (const [key, value] of Object.entries(config.apply(latest.current, field, id, info))) setValue(key, value);
    onClose();
  });

  // Un clic fuera del panel (y fuera del botón) lo cierra.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dialog.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [anchor, onClose]);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="sheet-catalog-dialog"
      onKeyDown={(e) => {
        // La lista abierta usa Esc para cerrarse (y lo marca como manejado).
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <p id={titleId} className="sheet-catalog-dialog__title">
        {label}
      </p>
      <div className={joinClasses("sheet-combo", "sheet-catalog", combo.expanded && "sheet-combo--open")}>
        <input
          type="text"
          aria-label={searchLabel}
          {...combo.inputProps}
          value={query}
          // El panel se abrió para buscar: el foco va directo al campo.
          autoFocus
          onChange={(e) => {
            setQuery(e.target.value);
            combo.search(e.target.value, SEARCH_DELAY_MS);
          }}
          onKeyDown={(e) => combo.onKeyDown(e, query)}
          onBlur={combo.close}
          spellCheck
          className="sheet-control sheet-field sheet-field--line sheet-combo__input"
        />
        <CatalogList combo={combo} kind={config.kind} label={searchLabel} />
      </div>
    </div>
  );
}
