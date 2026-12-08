"use client";

import { href, VIEW_PARAM, type Locale } from "@repo/i18n";
import { Button } from "@repo/ui/components/button";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { cardParam, type CardKind } from "../../../lib/cards";
import { forgeTabPath, type ForgeTabPath } from "../../../lib/forge";
import type { Dictionary } from "../dictionaries";
import { deleteItem } from "../library/actions";
import { readCard, setFavorite } from "./actions";
import { CardDialog, type CardRequest, type SavedCard } from "./card-editor";
import { CARD_FORMS } from "./card-forms/registry";
import type { CardPreset } from "./card-forms/shared";
import { CardViewDialog, type CardLoader, type CardTarget, type ViewedCard } from "./card-view";

type CardsDict = Dictionary["cards"];

/** Un conjuro o una dote de la lista: un resumen de la API (`SpellSummary`, `FeatSummary`). */
export interface CardRow {
  id: number;
  name: string;
  /** Lo que va a la derecha del nombre: la escuela de un conjuro. */
  detail?: string;
  /** Con `columns`, una celda por columna (en vez de `detail`): el daño, las propiedades y el peso de un arma. */
  cells?: readonly string[];
  mine: boolean;
  published: boolean;
  favorites: number;
  favorite: boolean;
}

/** Un grupo de la lista, con su título: un nivel en Conjuros, una categoría en Dotes y en Herbolario, una sección en la Forja. */
export interface CardSection {
  key: string;
  title: string;
  rows: CardRow[];
}

/** Los textos de la lista que cambian con el tipo: los cumplen `dict.spells`, `dict.feats`, `dict.herbarium` y `dict.forge`. */
export type BrowserLabels = Pick<
  Dictionary["spells"],
  "count" | "countOne" | "emptyTitle" | "emptyText" | "mine" | "community" | "star" | "unstar" | "starCount" | "starFailed"
>;

interface CardBrowserProps {
  kind: CardKind;
  /** Ruta canónica de la página: al cerrar un modal abierto desde la URL se vuelve a ella. */
  basePath: "/arcana" | "/arcana/herbarium" | "/feats" | ForgeTabPath;
  /** Lo que ya se sabe de una tarjeta nueva («Nueva»): en la Forja, la categoría de la pestaña. */
  preset?: CardPreset;
  /** Ya agrupadas y en orden; las vacías no se muestran. */
  sections: CardSection[];
  /**
   * La lista como tabla, una fila por tarjeta y un dato por columna, para comparar de un vistazo (armas y armaduras).
   * Va una sola tabla, con las secciones como filas de título, como en el libro. `name` encabeza la columna del nombre
   * y `cells`, las de `CardRow.cells`. `widths` (en %, el nombre primero) fija el ancho de cada columna, así no bailan
   * al filtrar. Sin esto, la lista va en grilla, con una sección por grupo.
   */
  columns?: { name: string; cells: readonly string[]; widths: readonly number[] };
  /** La tarjeta de `?ver=`, ya leída en el servidor. */
  initialView: CardTarget | null;
  /** La tarjeta propia de `?editar=`, ya leída en el servidor. */
  initialEdit: CardRequest | null;
  signedIn: boolean;
  locale: Locale;
  dict: CardsDict;
  labels: BrowserLabels;
}

/**
 * La lista de un tomo de tarjetas (Conjuros, Herbolario, Dotes o una pestaña de la Forja), por secciones. Cada tarjeta se abre para leerla; las propias se
 * editan y se borran desde ahí. La estrella marca favoritos (con sesión). Después de guardar, borrar o cambiar una
 * estrella se vuelve a leer la lista en el servidor, así los filtros («Mis favoritos») quedan al día.
 */
export function CardBrowser({
  kind,
  basePath,
  preset,
  sections,
  columns,
  initialView,
  initialEdit,
  signedIn,
  locale,
  dict,
  labels,
}: CardBrowserProps) {
  const router = useRouter();
  const [viewing, setViewing] = useState<CardTarget | null>(initialView);
  const [request, setRequest] = useState<CardRequest | null>(initialEdit);
  const [status, setStatus] = useState<string | null>(null);
  // Estrellas cambiadas acá y todavía no releídas del servidor: se ven al instante.
  const [stars, setStars] = useState<Record<number, Pick<CardRow, "favorite" | "favorites">>>({});
  const [, startStarring] = useTransition();
  const fromUrl = useRef(initialView !== null || initialEdit !== null);
  const loadCard: CardLoader = (k, id) => readCard(k, id, locale);
  const shown = sections.filter((s) => s.rows.length > 0);
  const total = shown.reduce((n, s) => n + s.rows.length, 0);

  /** Vino de `?ver=` o `?editar=`: al cerrar se saca el parámetro, pero se conservan los filtros. */
  function clearUrl() {
    if (!fromUrl.current) return;
    fromUrl.current = false;
    const params = new URLSearchParams(window.location.search);
    for (const key of ["ver", "view", "editar", "edit"]) params.delete(key);
    const query = params.toString();
    router.replace(`${href(locale, basePath)}${query ? `?${query}` : ""}`, { scroll: false });
  }

  function closeView() {
    setViewing(null);
    clearUrl();
  }

  function closeEditor() {
    setRequest(null);
    clearUrl();
  }

  /**
   * Después de guardar se vuelve a leer la lista. Un objeto de la Forja guardado en otra categoría (se escribió un
   * objeto mágico desde Armas, o se le cambió la categoría) no está en esta pestaña: se abre en la suya.
   */
  function saved({ card }: SavedCard) {
    closeEditor();
    const page = kind === "forge" && "section" in card ? forgeTabPath(card.category) : basePath;
    if (page !== basePath) {
      router.push(`${href(locale, page)}?${VIEW_PARAM[locale]}=${cardParam(kind, card.id)}`);
      return;
    }
    router.refresh();
  }

  function editViewed(viewed: ViewedCard) {
    setViewing(null);
    // `ViewedCard` y `CardRequest` comparten la forma `{ kind, card }`.
    setRequest(viewed);
  }

  async function remove(viewed: ViewedCard): Promise<string | null> {
    // La API reemplaza la tarjeta por una copia en los personajes que la usan.
    const result = await deleteItem(viewed.kind, String(viewed.card.id), locale);
    if (!result.ok) return result.error;
    closeView();
    router.refresh();
    return null;
  }

  function toggleStar(row: CardRow) {
    const current = stars[row.id] ?? row;
    const next = { favorite: !current.favorite, favorites: current.favorites + (current.favorite ? -1 : 1) };
    setStatus(null);
    setStars((s) => ({ ...s, [row.id]: next }));
    startStarring(async () => {
      const ok = await setFavorite(kind, row.id, next.favorite);
      if (!ok) {
        setStars((s) => ({ ...s, [row.id]: current }));
        setStatus(labels.starFailed);
        return;
      }
      router.refresh();
    });
  }

  const nameOf = (row: CardRow) => (
    <CardName row={row} labels={labels} onOpen={() => setViewing({ kind, id: row.id, name: row.name })} />
  );
  const starOf = (row: CardRow) => (
    <StarButton row={row} star={stars[row.id] ?? row} signedIn={signedIn} onToggle={() => toggleStar(row)} labels={labels} />
  );

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="m-0 text-ink-soft" role="status">
          {status ?? (total === 1 ? labels.countOne : labels.count.replace("{n}", String(total)))}
        </p>
        <Button onClick={() => setRequest({ kind })}>+ {CARD_FORMS[kind].title(dict, false)}</Button>
      </div>

      {total === 0 ? (
        <div className="flex flex-col gap-2 py-6">
          <h2 className="display m-0 text-[32px]">{labels.emptyTitle}</h2>
          <p className="m-0 max-w-[52ch] text-[19px]">{labels.emptyText}</p>
        </div>
      ) : columns ? (
        // Como en el libro: una sola tabla, con las secciones como filas de título.
        <CardTable kind={kind} sections={shown} columns={columns} nameOf={nameOf} starOf={starOf} />
      ) : (
        <div className="flex flex-col gap-10">
          {shown.map((section) => (
            <section key={section.key} aria-labelledby={`${kind}-section-${section.key}`}>
              <h2 id={`${kind}-section-${section.key}`} className="display m-0 mb-3 text-[28px]">
                {section.title}
              </h2>
              <ul className="m-0 grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-x-6 gap-y-1 p-0">
                {section.rows.map((row) => (
                  <li key={row.id} className="flex list-none items-baseline gap-1 border-b border-ink/15">
                    {nameOf(row)}
                    {starOf(row)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <CardDialog request={request} preset={preset} locale={locale} dict={dict} signedIn={signedIn} onSaved={saved} onClose={closeEditor} />
      <CardViewDialog
        target={viewing}
        load={loadCard}
        onEdit={editViewed}
        onDelete={remove}
        onClose={closeView}
        locale={locale}
        dict={dict}
      />
    </>
  );
}

type TableColumns = NonNullable<CardBrowserProps["columns"]>;

/**
 * Las secciones en una sola tabla: un encabezado de columnas arriba y, por sección, un `<tbody>` que abre con una fila
 * de título que cruza la tabla. El `<tbody>` lleva el nombre de su sección, así se la encuentra como antes la región.
 */
function CardTable({
  kind,
  sections,
  columns,
  nameOf,
  starOf,
}: {
  kind: CardKind;
  sections: CardSection[];
  columns: TableColumns;
  nameOf: (row: CardRow) => React.ReactNode;
  starOf: (row: CardRow) => React.ReactNode;
}) {
  // En un teléfono la tabla se desplaza en horizontal; el nombre y los títulos quedan fijos a la izquierda.
  const pinned = "sticky left-0 bg-paper md:static md:bg-transparent";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-180 table-fixed border-collapse text-left">
        <colgroup>
          {columns.widths.map((width, i) => (
            <col key={i} style={{ width: `${width}%` }} />
          ))}
          <col className="w-14" />
        </colgroup>
        <thead>
          <tr className="border-b border-ink/40">
            <th scope="col" className={`typed-label py-2 pr-4 text-left font-normal ${pinned}`}>
              {columns.name}
            </th>
            {columns.cells.map((label) => (
              <th key={label} scope="col" className="typed-label py-2 pr-4 text-left font-normal">
                {label}
              </th>
            ))}
            <td />
          </tr>
        </thead>
        {sections.map((section, s) => {
          const id = `${kind}-section-${section.key}`;
          return (
            <tbody key={section.key} aria-labelledby={id}>
              <tr className="border-b border-ink/40">
                <th
                  id={id}
                  scope="colgroup"
                  colSpan={columns.cells.length + 2}
                  className={`display pb-1 text-[22px] font-normal ${s === 0 ? "pt-4" : "pt-8"}`}
                >
                  {/* La celda cruza toda la tabla: lo que queda fijo al desplazar es el texto, no la celda. */}
                  <span className="sticky left-0">{section.title}</span>
                </th>
              </tr>
              {section.rows.map((row) => (
                <tr key={row.id} className="border-b border-ink/15 align-baseline">
                  <th scope="row" className={`pr-4 font-normal ${pinned}`}>
                    {nameOf(row)}
                  </th>
                  {columns.cells.map((label, i) => (
                    <td key={label} className="py-2 pr-4 text-[15px] text-ink-soft">
                      {row.cells?.[i]}
                    </td>
                  ))}
                  <td className="w-px">{starOf(row)}</td>
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

/** El nombre de una tarjeta, que la abre para leerla, con «Tuya» o «Comunidad» y, en la grilla, su dato a la derecha. */
function CardName({ row, labels, onOpen }: { row: CardRow; labels: BrowserLabels; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className="flex min-w-0 flex-1 items-baseline gap-2 py-2 text-left hover:text-oxblood focus-visible:text-oxblood"
    >
      <span className="text-[19px]">{row.name}</span>
      {row.mine && <span className="typed-label text-[12px] text-oxblood">{labels.mine}</span>}
      {!row.mine && row.published && <span className="typed-label text-[12px] text-sepia">{labels.community}</span>}
      {row.detail && !row.cells && <span className="ml-auto shrink-0 text-[14px] text-ink-soft">{row.detail}</span>}
    </button>
  );
}

/** La estrella con su cuenta. Sin sesión se ve la cuenta, pero no se puede marcar. */
function StarButton({
  row,
  star,
  signedIn,
  onToggle,
  labels,
}: {
  row: CardRow;
  star: Pick<CardRow, "favorite" | "favorites">;
  signedIn: boolean;
  onToggle: () => void;
  labels: BrowserLabels;
}) {
  const count = star.favorites > 0 ? <span className="text-[13px] tabular-nums">{star.favorites}</span> : null;
  if (!signedIn) {
    return count ? (
      <span className="flex shrink-0 items-center gap-1 px-2 text-ink-soft" aria-label={labels.starCount.replace("{n}", String(star.favorites))}>
        <span aria-hidden="true">☆</span>
        {count}
      </span>
    ) : null;
  }
  return (
    <button
      type="button"
      aria-pressed={star.favorite}
      aria-label={(star.favorite ? labels.unstar : labels.star).replace("{name}", row.name)}
      onClick={onToggle}
      className={`flex shrink-0 cursor-pointer items-center gap-1 px-2 py-2 text-[18px] leading-none hover:text-oxblood focus-visible:text-oxblood ${
        star.favorite ? "text-oxblood" : "text-ink-soft"
      }`}
    >
      <span aria-hidden="true">{star.favorite ? "★" : "☆"}</span>
      {count}
    </button>
  );
}
