"use client";

import type { Locale } from "@repo/i18n";
import type { SpellInfo, SpellRef } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Layers } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SpellCard } from "../../../lib/cards";
import { Mark, spellDetail, spellParts, withSpans } from "../arcana/card-view";
import type { Dictionary } from "../dictionaries";

type CardsDict = Dictionary["cards"];

/** Cartas por hoja A4: 3 × 3 de 63 × 88 mm (tamaño póker), como los mazos de conjuros impresos. */
const COLUMNS = 3;
const PER_PAGE = 9;

/** Tamaño del texto de la carta, en pt: arranca en el máximo y baja hasta que entra (`fitText`). */
const BODY_MAX_PT = 7;
const BODY_MIN_PT = 4.4;
const BODY_STEP_PT = 0.2;

/** Lo que el atributo `data-print` de `<html>` vale mientras se imprime el mazo (ver `globals.css`). */
const PRINT_TARGET = "spells";

/** La hoja del mazo: A4 vertical, sin márgenes (la grilla de 189 × 264 mm se centra sola). */
const DECK_PAGE = "@page { size: A4 portrait; margin: 0; }";

/**
 * Un conjuro escrito a mano en la hoja (no apunta al catálogo): la carta lleva lo que tiene la fila. Sin escuela,
 * duración ni componentes verbales y somáticos, que la hoja no guarda: salen como raya.
 */
export function inlineSpellCard(info: SpellInfo): SpellCard {
  return {
    id: 0,
    level: info.lvl,
    name: info.name,
    school: "",
    mine: false,
    description: info.notes ?? "",
    casting_time: info.time ?? "",
    range: info.range ?? "",
    duration: null,
    verbal: null,
    somatic: null,
    concentration: Boolean(info.conc),
    ritual: Boolean(info.ritual),
    material: Boolean(info.mat),
    material_text: null,
    higher_levels: null,
    classes: [],
    source: "homebrew",
    locale: null,
    published: false,
    favorites: 0,
    favorite: false,
  };
}

/** El nombre de una fila de conjuros de la hoja: `cantrips_and_spells.3.name`. */
const SPELL_ROW_NAME = /^cantrips_and_spells\.\d+\.name$/;

/** Si alguna fila de conjuros de la hoja tiene nombre: sin ninguno no hay mazo. */
export const hasSpellRows = (values: Readonly<Record<string, unknown>>) =>
  Object.entries(values).some(([key, value]) => SPELL_ROW_NAME.test(key) && typeof value === "string" && value.trim() !== "");

/** Por nivel y, dentro de cada nivel, por nombre: así el mazo queda ordenado como un libro de conjuros. */
const byLevel = (a: SpellCard, b: SpellCard) => a.level - b.level || a.name.localeCompare(b.name);

interface PrintSpellsButtonProps {
  /** Los conjuros de la hoja al tocar el botón: un id del catálogo o la fila escrita a mano. */
  spells: () => readonly SpellRef[];
  /** Lee la tarjeta completa de un conjuro (`readCard` o, en un link compartido, `readSharedSpell`). */
  load: (id: number) => Promise<SpellCard | null>;
  /** La clase del personaje al tocar el botón, para el pie de las cartas. */
  ownerClass?: () => string | undefined;
  /** El nombre del personaje: el archivo se llama «Conjuros de …». */
  name?: () => string | null | undefined;
  disabled?: boolean;
  locale: Locale;
  dict: Dictionary["characters"]["spellDeck"];
  cardsDict: CardsDict;
  /** El nombre del sitio, chico, en el dorso. */
  siteName: string;
}

/**
 * «Imprimir conjuros»: arma un mazo con los conjuros que tiene el personaje, para imprimir a doble faz (frente en las
 * páginas impares, dorso en las pares, espejado para que cada dorso caiga detrás de su carta), y abre el diálogo de
 * impresión. El mazo solo existe mientras dura la impresión.
 */
export function PrintSpellsButton({ spells, load, ownerClass, name, disabled, locale, dict, cardsDict, siteName }: PrintSpellsButtonProps) {
  const [busy, setBusy] = useState(false);
  const [deck, setDeck] = useState<{ cards: SpellCard[]; ownerClass?: string; title?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function prepare() {
    setBusy(true);
    setError(null);
    try {
      const refs = spells();
      const loaded = await Promise.all(
        refs.map((ref) => (typeof ref === "number" ? load(ref).catch(() => null) : Promise.resolve(inlineSpellCard(ref)))),
      );
      const cards = loaded.filter((card): card is SpellCard => card !== null).sort(byLevel);
      if (cards.length === 0) {
        setError(refs.length === 0 ? dict.none : dict.loadFailed);
        return;
      }
      const who = name?.()?.trim();
      setDeck({ cards, ownerClass: ownerClass?.(), title: who ? dict.fileName.replace("{name}", who) : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={prepare} disabled={disabled || busy}>
        <Layers aria-hidden="true" />
        {busy ? dict.preparing : dict.print}
      </Button>
      {error && (
        <p role="status" className="m-0 basis-full text-[15px] text-oxblood">
          {error}
        </p>
      )}
      {deck && <SpellDeck {...deck} locale={locale} dict={cardsDict} siteName={siteName} onDone={() => setDeck(null)} />}
    </>
  );
}

/**
 * El mazo, montado en `<body>` fuera de la vista: ahí se mide (el texto de cada carta se achica hasta entrar) y,
 * listo, se imprime. Al cerrar el diálogo de impresión se desmonta.
 */
function SpellDeck({
  cards,
  ownerClass,
  title,
  locale,
  dict,
  siteName,
  onDone,
}: {
  cards: SpellCard[];
  ownerClass?: string;
  title?: string;
  locale: Locale;
  dict: CardsDict;
  siteName: string;
  onDone: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // Antes de pintar: cada texto, al tamaño más grande que entra en su carta.
  useLayoutEffect(() => {
    root.current?.querySelectorAll<HTMLElement>(".ci-deck-card__body").forEach(fitText);
  }, [cards]);

  useEffect(() => {
    const html = document.documentElement;
    const previousTitle = document.title;
    html.dataset.print = PRINT_TARGET;
    if (title) document.title = title;
    // La hoja A4 va acá y no en `globals.css`: el `@page` de la hoja de personaje (603,12 × 774 pt) vale para toda la
    // página, y este, que va después, le gana solo mientras se imprime el mazo.
    const pageSize = document.createElement("style");
    pageSize.textContent = DECK_PAGE;
    document.head.append(pageSize);
    const restore = () => {
      delete html.dataset.print;
      document.title = previousTitle;
      pageSize.remove();
    };
    const finish = () => {
      restore();
      done.current();
    };
    window.addEventListener("afterprint", finish, { once: true });
    // Se espera a que la letra del sitio esté cargada (si no, el texto se mediría con la fuente de reemplazo), se vuelve a
    // ajustar y, un cuadro después, con los tamaños ya aplicados, se imprime.
    let frame = 0;
    let live = true;
    void document.fonts.ready.then(() => {
      if (!live) return;
      root.current?.querySelectorAll<HTMLElement>(".ci-deck-card__body").forEach(fitText);
      frame = requestAnimationFrame(() => window.print());
    });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", finish);
      restore();
    };
  }, [title]);

  const pages: SpellCard[][] = [];
  for (let i = 0; i < cards.length; i += PER_PAGE) pages.push(cards.slice(i, i + PER_PAGE));

  return createPortal(
    <div ref={root} className="ci-deck" aria-hidden="true">
      {pages.map((page, p) => (
        <div key={p} className="contents">
          <div className="ci-deck__page">
            {slots(page).map((card, i) =>
              card ? <SpellFront key={i} card={card} ownerClass={ownerClass} locale={locale} dict={dict} /> : <div key={i} />,
            )}
          </div>
          <div className="ci-deck__page">
            {mirrored(slots(page)).map((card, i) => (card ? <SpellBack key={i} card={card} dict={dict} siteName={siteName} /> : <div key={i} />))}
          </div>
        </div>
      ))}
    </div>,
    document.body,
  );
}

/** Las 9 casillas de una hoja: las cartas y, si faltan, huecos. */
const slots = (page: SpellCard[]): (SpellCard | null)[] => Array.from({ length: PER_PAGE }, (_, i) => page[i] ?? null);

/**
 * El dorso de cada fila, al revés: al dar vuelta la hoja por el borde largo (la opción por defecto de la doble faz),
 * la columna de la izquierda queda a la derecha. Así cada dorso cae detrás de su carta.
 */
const mirrored = <T,>(cells: T[]): T[] => {
  const out: T[] = [];
  for (let row = 0; row < cells.length; row += COLUMNS) out.push(...cells.slice(row, row + COLUMNS).reverse());
  return out;
};

/** Achica el texto de a poco hasta que entra en la carta (o llega al mínimo legible). */
function fitText(body: HTMLElement) {
  let size = BODY_MAX_PT;
  body.style.fontSize = `${size}pt`;
  while (body.scrollHeight > body.clientHeight + 1 && size > BODY_MIN_PT) {
    size = Math.max(BODY_MIN_PT, size - BODY_STEP_PT);
    body.style.fontSize = `${size}pt`;
  }
}

/** El frente: las mismas partes que la carta del modal (`spellParts`), a tamaño de carta impresa. */
function SpellFront({ card, ownerClass, locale, dict }: { card: SpellCard; ownerClass?: string; locale: Locale; dict: CardsDict }) {
  const parts = spellParts(card, locale, dict, ownerClass);
  return (
    <article className="ci-deck-card">
      <header className="ci-deck-card__title">
        <span>{card.name}</span>
        {parts.titleMark && <span className="ci-deck-card__title-mark">{parts.titleMark}</span>}
      </header>
      <dl className="ci-deck-card__stats">
        {withSpans(parts.stats).map(({ stat, wide }) => (
          <div key={stat.label} className={wide ? "ci-deck-card__stat ci-deck-card__stat--wide" : "ci-deck-card__stat"}>
            <dt>{stat.label}</dt>
            <dd>
              {stat.text}
              {stat.mark && <Mark small>{stat.mark}</Mark>}
            </dd>
          </div>
        ))}
      </dl>
      {parts.band && <p className="ci-deck-card__band">{parts.band}</p>}
      <div className="ci-deck-card__body">{parts.body}</div>
      <footer className="ci-deck-card__foot">
        <span className="min-w-0 truncate">{parts.owner ?? dict.spell}</span>
        <span className="shrink-0">{spellDetail(card, dict)}</span>
      </footer>
    </article>
  );
}

/** El dorso: el nivel en las esquinas y en el centro, dentro de un rombo, y debajo la escuela. */
function SpellBack({ card, dict, siteName }: { card: SpellCard; dict: CardsDict; siteName: string }) {
  const school = card.school ? (dict.schools[card.school as keyof CardsDict["schools"]] ?? card.school) : "";
  const level = card.level === 0 ? dict.cantrip : String(card.level);
  return (
    <article className="ci-deck-back">
      <div className="ci-deck-back__inner">
        <span className="ci-deck-back__corner ci-deck-back__corner--top">{card.level}</span>
        <span className="ci-deck-back__corner ci-deck-back__corner--bottom">{card.level}</span>
        <svg className="ci-deck-back__diamond" viewBox="0 0 100 140" aria-hidden="true">
          <path d="M50 4 L96 70 L50 136 L4 70 Z" />
          <path d="M50 14 L88 70 L50 126 L12 70 Z" />
          <path d="M50 4 V14 M96 70 H88 M50 136 V126 M4 70 H12" />
        </svg>
        <div className="ci-deck-back__center">
          <span className="ci-deck-back__eyebrow">{dict.spell}</span>
          <span className={card.level === 0 ? "ci-deck-back__level ci-deck-back__level--word" : "ci-deck-back__level"}>{level}</span>
          {school && <span className="ci-deck-back__school">{school}</span>}
        </div>
        <span className="ci-deck-back__site">{siteName}</span>
      </div>
    </article>
  );
}
