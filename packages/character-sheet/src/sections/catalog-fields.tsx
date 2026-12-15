"use client";

/**
 * Campos que buscan en el catálogo (`docs/specs/user-cards.md`, `docs/specs/herbarium.md`, `docs/specs/forge.md`):
 * el nombre de cada conjuro de la página 2, el botón «Agregar dote» junto a las dotes de la página 1, y «Agregar del
 * herbolario» y «Agregar de la forja» en el equipo de la página 2. Buscan en la SRD y en las tarjetas del usuario con
 * el `CatalogPicker` que pasa quien monta la hoja; al final de la lista siempre está «+ Crear …» con lo escrito.
 *
 * Elegir un resultado llena la fila (o agrega la línea de la dote o del equipo) y anota a qué id apunta en
 * `extra.spell_refs`, `extra.feat_refs` o `extra.gear_refs`. Escribir a mano sigue funcionando: sin referencia, al
 * guardar es homebrew en línea. El panel de búsqueda (`CatalogPopover`) lo usan también las armas y la armadura de la
 * Forja (`forge-fields.tsx`).
 */
import { translate, type Locale, type Localized } from "@repo/i18n";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref, type RefObject } from "react";
import {
  FEAT_REFS_KEY,
  GEAR_REFS_KEY,
  SPELL_REFS_KEY,
  appendFeatLine,
  appendGearItem,
  asSpellInfo,
  countGearItem,
  matchesFilter,
  orderHits,
  readRef,
  spellRowValues,
  withListRef,
  withRef,
  type CatalogFilter,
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
  createForge: { es: "+ Crear objeto «{name}»", en: "+ Create item “{name}”", pt: "+ Criar item «{name}»" },
  addForge: { es: "Agregar de la forja", en: "Add from the forge", pt: "Adicionar da forja" },
  searchForge: { es: "Buscar en la forja", en: "Search the forge", pt: "Buscar na forja" },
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

/** Las secciones de la Forja (`docs/glossary.md`, «Forja: categorías y secciones»), por `categoría.sección`. */
const FORGE_SECTIONS: Record<string, Localized> = {
  "weapon.simple_melee": { es: "Cuerpo a cuerpo sencillas", en: "Simple melee", pt: "Corpo a corpo simples" },
  "weapon.simple_ranged": { es: "A distancia sencillas", en: "Simple ranged", pt: "À distância simples" },
  "weapon.martial_melee": { es: "Cuerpo a cuerpo marciales", en: "Martial melee", pt: "Corpo a corpo marciais" },
  "weapon.martial_ranged": { es: "A distancia marciales", en: "Martial ranged", pt: "À distância marciais" },
  "armor.light": { es: "Armaduras ligeras", en: "Light armor", pt: "Armaduras leves" },
  "armor.medium": { es: "Armaduras medias", en: "Medium armor", pt: "Armaduras médias" },
  "armor.heavy": { es: "Armaduras pesadas", en: "Heavy armor", pt: "Armaduras pesadas" },
  "armor.shield": { es: "Escudos", en: "Shields", pt: "Escudos" },
  "magic.armor": { es: "Armaduras mágicas", en: "Magic armor", pt: "Armaduras mágicas" },
  "magic.weapon": { es: "Armas mágicas", en: "Magic weapons", pt: "Armas mágicas" },
  "magic.ring": { es: "Anillos", en: "Rings", pt: "Anéis" },
  "magic.rod": { es: "Varas", en: "Rods", pt: "Bastões" },
  "magic.scroll": { es: "Pergaminos", en: "Scrolls", pt: "Pergaminhos" },
  "magic.staff": { es: "Bastones", en: "Staffs", pt: "Cajados" },
  "magic.wand": { es: "Varitas", en: "Wands", pt: "Varinhas" },
  "magic.wondrous": { es: "Objetos maravillosos", en: "Wondrous items", pt: "Itens maravilhosos" },
  "trinket.trinket": { es: "Baratijas", en: "Trinkets", pt: "Bugigangas" },
  "gear.adventuring_gear": { es: "Equipo de aventurero", en: "Adventuring gear", pt: "Equipamento de aventura" },
  "gear.ammunition": { es: "Munición", en: "Ammunition", pt: "Munição" },
  "gear.focus": { es: "Canalizadores", en: "Spellcasting focuses", pt: "Focos de conjuração" },
  "gear.pack": { es: "Paquetes de equipo", en: "Equipment packs", pt: "Pacotes de equipamento" },
  "gear.tool": { es: "Herramientas", en: "Tools", pt: "Ferramentas" },
  "gear.mount": { es: "Monturas", en: "Mounts", pt: "Montarias" },
  "gear.vehicle": { es: "Arreos y vehículos", en: "Tack and vehicles", pt: "Arreios e veículos" },
  "gear.ship": { es: "Barcos", en: "Ships", pt: "Navios" },
};

/** Las pestañas de la Forja, para un resultado con una sección que la hoja no conoce. */
const FORGE_CATEGORIES: Record<string, Localized> = {
  weapon: { es: "Armas", en: "Weapons", pt: "Armas" },
  armor: { es: "Armaduras", en: "Armor", pt: "Armaduras" },
  magic: { es: "Objetos mágicos", en: "Magic items", pt: "Itens mágicos" },
  trinket: { es: "Baratijas", en: "Trinkets", pt: "Bugigangas" },
  gear: { es: "Objetos no mágicos", en: "Mundane items", pt: "Itens comuns" },
};

const RARITIES: Record<string, Localized> = {
  common: { es: "común", en: "common", pt: "comum" },
  uncommon: { es: "infrecuente", en: "uncommon", pt: "incomum" },
  rare: { es: "raro", en: "rare", pt: "raro" },
  very_rare: { es: "muy raro", en: "very rare", pt: "muito raro" },
  legendary: { es: "legendario", en: "legendary", pt: "lendário" },
  artifact: { es: "artefacto", en: "artifact", pt: "artefato" },
  varies: { es: "rareza variable", en: "rarity varies", pt: "raridade variável" },
};

const CREATE_TEXT: Record<CatalogKind, Localized> = {
  spell: TEXT.createSpell,
  feat: TEXT.createFeat,
  herb: TEXT.createHerb,
  forge: TEXT.createForge,
};

/** Una opción de la lista: un resultado, o crear una tarjeta con lo escrito. */
type Entry = { hit: CatalogHit } | { create: string };

/** El valor del último render, para leerlo después de un `await` (los valores de la hoja pueden haber cambiado). */
export function useLatest<T>(value: T) {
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
  filter?: CatalogFilter,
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
      // El filtro solo viaja si lo hay: así un picker sin filtros sigue recibiendo lo de siempre.
      (filter ? picker.search(kind, query, filter) : picker.search(kind, query))
        // Sin resultados igual se puede crear: el error de red no corta la carga de la hoja.
        .catch((): CatalogHit[] => [])
        .then((hits) => {
          if (mine !== ticket.current) return;
          setResults({ query, hits: orderHits(hits.filter((hit) => matchesFilter(hit, filter))) });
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
        const made = await (filter ? picker.create(kind, entry.create, filter) : picker.create(kind, entry.create));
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

/** El detalle de un resultado, según el tipo: nivel, categoría, o sección y rareza; y si es de la SRD o propio. */
function hitDetail(hit: CatalogHit, kind: CatalogKind, locale: Locale): string {
  const t = (text: Localized | undefined) => (text ? translate(text, locale) : "");
  const of = (labels: Record<string, Localized>, key: string | undefined) => t(key === undefined ? undefined : labels[key]);
  const details: Record<CatalogKind, () => string[]> = {
    spell: () => [hit.level === undefined ? "" : hit.level === 0 ? t(TEXT.cantrip) : t(TEXT.level).replace("{n}", String(hit.level))],
    feat: () => [of(FEAT_CATEGORIES, hit.category)],
    herb: () => [of(HERB_CATEGORIES, hit.category), of(RARITIES, hit.rarity)],
    forge: () => [of(FORGE_SECTIONS, `${hit.category}.${hit.section}`) || of(FORGE_CATEGORIES, hit.category), of(RARITIES, hit.rarity)],
  };
  const detail = details[kind]().filter(Boolean).join(", ");
  return [detail, hit.mine ? t(TEXT.mine) : "SRD"].filter(Boolean).join(" · ");
}

function CatalogList({
  combo,
  kind,
  label,
  create,
}: {
  combo: ReturnType<typeof useCatalogCombobox>;
  kind: CatalogKind;
  label: string;
  /** «+ Crear …» propio (p. ej. «+ Crear arma …»); sin esto, el del tipo. */
  create?: Localized;
}) {
  const locale = useSheetLocale();
  const createText = translate(create ?? CREATE_TEXT[kind], locale);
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

/** Qué busca un panel: el tipo, el filtro (solo en la Forja) y sus textos. */
export interface SearchConfig {
  kind: CatalogKind;
  /** Rótulo del botón y título del panel. */
  label: Localized;
  /** Nombre del campo de búsqueda. */
  searchLabel: Localized;
  filter?: CatalogFilter;
  /** «+ Crear …» propio; sin esto, el del tipo. */
  create?: Localized;
}

/** El dibujo de un botón «Agregar …»: el «+» de siempre, una hoja (herbolario) o un yunque (Forja). */
export type AddIcon = "plus" | "herb" | "forge";

/** Un botón «Agregar …» de un área de texto: qué busca, su dibujo y cómo cambia la hoja al elegir. */
interface AddConfig extends SearchConfig {
  icon: AddIcon;
  /** Los valores a escribir: la línea nueva y la referencia. */
  apply(values: SheetValues, field: Field, id: number, info: CatalogInfo): SheetValues;
}

const ADD_FEAT: AddConfig = {
  kind: "feat",
  icon: "plus",
  label: TEXT.addFeat,
  searchLabel: TEXT.searchFeat,
  apply: (values, field, id, info) => ({
    [field.key]: appendFeatLine(asText(values[field.key]), info),
    [FEAT_REFS_KEY]: withRef(values[FEAT_REFS_KEY], info.name, id),
  }),
};

/**
 * Agrega al equipo el nombre de una tarjeta y su referencia con tipo. Si el nombre ya estaba (una «Cuerda» de la otra
 * tabla), la referencia se suma a una lista en el orden del texto.
 */
const appendGearRef = (values: SheetValues, field: Field, ref: { herb: number } | { forge: number }, name: string): SheetValues => {
  const text = asText(values[field.key]);
  return {
    [field.key]: appendGearItem(text, name),
    [GEAR_REFS_KEY]: withListRef(values[GEAR_REFS_KEY], name, ref, countGearItem(text, name)),
  };
};

const ADD_HERB: AddConfig = {
  kind: "herb",
  icon: "herb",
  label: TEXT.addHerb,
  searchLabel: TEXT.searchHerb,
  apply: (values, field, id, info) => appendGearRef(values, field, { herb: id }, info.name),
};

const ADD_FORGE: AddConfig = {
  kind: "forge",
  icon: "forge",
  label: TEXT.addForge,
  searchLabel: TEXT.searchForge,
  apply: (values, field, id, info) => appendGearRef(values, field, { forge: id }, info.name),
};

/**
 * Un área de texto con, si hay picker y la hoja es editable, un botón por configuración en la esquina de arriba a la
 * derecha, uno al lado del otro. Cada uno abre su panel de búsqueda; elegir agrega la línea al final y recuerda el id.
 */
function CatalogArea({ field, ariaLabel, size, configs }: { field: Field; ariaLabel?: string; size: number; configs: readonly AddConfig[] }) {
  const picker = useCatalogPicker();
  const readOnly = useSheetReadOnly();
  const area = <TextArea field={field} ariaLabel={ariaLabel} size={size} />;
  if (!picker || readOnly) return area;
  return (
    <>
      {area}
      {configs.map((config, i) => (
        <AddFromCatalog key={config.kind} field={field} picker={picker} config={config} slot={configs.length - 1 - i} />
      ))}
    </>
  );
}

/** Las dotes: el botón «Agregar dote» agrega la línea «Nombre: descripción». */
export function FeatsField({ field, ariaLabel, size = 7 }: { field: Field; ariaLabel?: string; size?: number }) {
  return <CatalogArea field={field} ariaLabel={ariaLabel} size={size} configs={[ADD_FEAT]} />;
}

/** El equipo: «Agregar del herbolario» y «Agregar de la forja» suman el nombre al final, separado por «, ». */
export function EquipmentField({ field, ariaLabel, size = 7 }: { field: Field; ariaLabel?: string; size?: number }) {
  return <CatalogArea field={field} ariaLabel={ariaLabel} size={size} configs={[ADD_HERB, ADD_FORGE]} />;
}

/** Lado del botón «Agregar …», en pt de la hoja. */
export const ADD_BUTTON = 9;
/** Separación entre dos botones «Agregar …» de la misma esquina. */
const ADD_GAP = 1.5;

/** El botón redondo «Agregar …» con su dibujo, en `left`/`top` (pt de la hoja). */
export function AddButton({
  label,
  icon,
  left,
  top,
  open,
  disabled = false,
  title,
  onClick,
  buttonRef,
}: {
  label: string;
  icon: AddIcon;
  left: number;
  top: number;
  open: boolean;
  disabled?: boolean;
  /** Lo que dice al pasar el mouse; sin esto, `label`. */
  title?: string;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={title ?? label}
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={disabled}
      className={joinClasses("sheet-control sheet-combo__button sheet-combo__add sheet-catalog__add", icon !== "plus" && `sheet-catalog__add--${icon}`)}
      style={{ position: "absolute", left: pt(left), top: pt(top), width: pt(ADD_BUTTON), height: pt(ADD_BUTTON) }}
      onClick={onClick}
    />
  );
}

/** `slot` 0 es el botón de la esquina; 1, el de su izquierda. */
function AddFromCatalog({ field, picker, config, slot }: { field: Field; picker: CatalogPicker; config: AddConfig; slot: number }) {
  const { setValue } = useSheet();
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
      <AddButton
        buttonRef={button}
        label={label}
        icon={config.icon}
        left={x + w - ADD_BUTTON - 1 - slot * (ADD_BUTTON + ADD_GAP)}
        top={y + 1}
        open={open}
        onClick={() => setOpen((o) => !o)}
      />
      {open && (
        // Alineado al borde derecho del área.
        <CatalogPopover
          picker={picker}
          config={config}
          anchor={button}
          style={{ right: pt(PAGE_WIDTH - x - w), width: pt(w), ...place }}
          onChoose={(id, info, values) => {
            for (const [key, value] of Object.entries(config.apply(values, field, id, info))) setValue(key, value);
          }}
          onClose={close}
        />
      )}
    </>
  );
}

/**
 * El panel de búsqueda de un botón, ubicado en la página (`style`: `top` o `bottom`, `left` o `right` y `width`, en
 * pt). Elegir llama a `onChoose` con los valores de la hoja en ese momento y cierra el panel. `children` va debajo
 * de la búsqueda (p. ej. «Sin armadura»).
 */
export function CatalogPopover({
  picker,
  config,
  anchor,
  style,
  onChoose,
  onClose,
  children,
}: {
  picker: CatalogPicker;
  config: SearchConfig;
  /** El botón que lo abrió: un clic ahí no cuenta como «afuera». Va la ref, no el nodo: se lee al hacer clic. */
  anchor: RefObject<HTMLElement | null>;
  style: CSSProperties;
  onChoose: (id: number, info: CatalogInfo, values: SheetValues) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="sheet-catalog-popover" style={style}>
      <CatalogDialog picker={picker} config={config} anchor={anchor} onChoose={onChoose} onClose={onClose}>
        {children}
      </CatalogDialog>
    </div>
  );
}

function CatalogDialog({
  picker,
  config,
  anchor,
  onChoose,
  onClose,
  children,
}: {
  picker: CatalogPicker;
  config: SearchConfig;
  anchor: RefObject<HTMLElement | null>;
  onChoose: (id: number, info: CatalogInfo, values: SheetValues) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { values } = useSheet();
  const locale = useSheetLocale();
  const latest = useLatest(values);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const label = translate(config.label, locale);
  const searchLabel = translate(config.searchLabel, locale);

  const combo = useCatalogCombobox(
    config.kind,
    picker,
    (id, info) => {
      onChoose(id, info, latest.current);
      onClose();
    },
    config.filter,
  );

  // Un clic fuera del panel (y fuera del botón) lo cierra.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dialog.current?.contains(target) || anchor.current?.contains(target)) return;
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
        <CatalogList combo={combo} kind={config.kind} label={searchLabel} create={config.create} />
      </div>
      {children}
    </div>
  );
}
