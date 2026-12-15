"use client";

import type { Locale } from "@repo/i18n";
import { CLASSES } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@repo/ui/components/dialog";
import { XIcon } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { unknownKind, type AnyCard, type CardKind, type CardOf, type FeatCard, type HerbCard, type SpellCard } from "../../../lib/cards";
import { isArmorStats, isWeaponStats, type ForgeCard } from "../../../lib/forge";
import type { Dictionary } from "../dictionaries";
import {
  acText,
  costText as forgeCostText,
  damageText,
  donDoffText,
  kindLine,
  masteryText,
  propertiesText,
  weightText,
  type ForgeDict,
} from "../forge/forge-format";
import { machineLabel } from "./card-parts";
import { RichText } from "./rich-text";

type CardsDict = Dictionary["cards"];

/** Una tarjeta leída, con su tipo: `{ kind: "spell"; card: SpellCard } | { kind: "feat"; card: FeatCard } | …`. */
export type ViewedCard = { [K in CardKind]: { kind: K; card: CardOf<K> } }[CardKind];

/**
 * Qué tarjeta mostrar. `name` (si se sabe) es el título mientras llega; `card`, la tarjeta ya leída (Arcana con
 * `?ver=`), que entonces no se vuelve a pedir.
 */
export interface CardTarget {
  kind: CardKind;
  id: number;
  name?: string;
  card?: AnyCard;
}

/** Lee una tarjeta: `null` si no existe, no se puede ver o la API no responde. */
export type CardLoader = (kind: CardKind, id: number) => Promise<AnyCard | null>;

interface CardViewDialogProps {
  /** `null` cierra el modal. */
  target: CardTarget | null;
  load: CardLoader;
  /** Con `onEdit`, una tarjeta propia muestra «Editar» (Arcana). En la hoja se lee nomás. */
  onEdit?: (viewed: ViewedCard) => void;
  /** Con `onDelete`, una tarjeta propia muestra «Eliminar», con confirmación. Devuelve el error, o `null` si se borró. */
  onDelete?: (viewed: ViewedCard) => Promise<string | null>;
  /**
   * La clase del personaje que tiene la tarjeta, si se abrió desde una hoja: va al pie de la carta, donde las cartas
   * de conjuro del libro dicen «Explorador». Sin ella, el pie lleva las clases del conjuro, o el tomo.
   */
  ownerClass?: string;
  onClose: () => void;
  locale: Locale;
  dict: CardsDict;
}

/**
 * La tarjeta completa de un conjuro, una dote, una entrada del herbolario o un objeto de la Forja, para leerla
 * (`docs/specs/user-cards.md`, «Ver una tarjeta»). Se ve como una carta de conjuro de D&D 2024: marco del color del
 * tipo, el nombre en una cápsula, las casillas en una grilla de dos, una banda con el material (o el requisito, o la
 * sintonización), el texto en el panel de papel y, en el pie, quién la usa y qué es.
 */
export function CardViewDialog({ target, load, onEdit, onDelete, ownerClass, onClose, locale, dict }: CardViewDialogProps) {
  // Lo último que se abrió sigue a la vista mientras el modal se cierra (la animación de salida).
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const loaded = useLoadedCard(shown, load);

  let title = shown?.name ?? dict.working;
  let parts: CardParts = {
    stats: [],
    body: (
      <p role="status" className="m-0 text-ink-soft">
        {dict.working}
      </p>
    ),
  };
  if (loaded === null) {
    parts = {
      stats: [],
      body: (
        <p role="alert" className="m-0 text-oxblood">
          {dict.loadFailed}
        </p>
      ),
    };
  } else if (loaded) {
    title = loaded.card.name;
    parts = cardParts(loaded, locale, dict, ownerClass);
  }

  const [kindLabel, detail] = loaded ? typeParts(loaded, dict) : [KIND_LABEL[shown?.kind ?? "spell"](dict), ""];
  const source = loaded ? origin(loaded, dict) : null;
  const actions = loaded && loaded.card.mine && (onEdit || onDelete);

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      {/* El modal no tiene papel propio: la carta es la superficie, con su marco y su sombra. */}
      <DialogContent className="max-w-[460px] gap-0 border-0 bg-transparent p-0 shadow-none [scrollbar-color:var(--sepia)_transparent] [scrollbar-width:thin]">
        {shown && (
          <article className="ci-card" data-kind={shown.kind}>
            <header className="ci-card__title">
              <div className="min-w-0 flex-1 px-11 text-center">
                <DialogTitle className="m-0 pr-0 text-[clamp(21px,5.2vw,27px)] leading-[1.05]">{title}</DialogTitle>
                {parts.titleMark && <p className="ci-card__title-mark">{parts.titleMark}</p>}
              </div>
              <DialogClose render={<Button variant="ghost" size="icon" className="absolute top-1/2 right-2 size-8 -translate-y-1/2" />}>
                <XIcon />
                <span className="sr-only">{dict.close}</span>
              </DialogClose>
            </header>

            {parts.stats.length > 0 && (
              <dl className="ci-card__stats">
                {withSpans(parts.stats).map(({ stat, wide }) => (
                  <div key={stat.label} className={wide ? "ci-card__stat col-span-2" : "ci-card__stat"}>
                    <dt>{stat.label}</dt>
                    <dd>
                      {stat.text}
                      {stat.mark && <Mark small>{stat.mark}</Mark>}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {parts.band && <p className="ci-card__band">{parts.band}</p>}

            <div className="ci-card__body">
              {parts.marks && parts.marks.length > 0 && (
                <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                  {parts.marks.map((mark) => (
                    <Mark key={mark}>{mark}</Mark>
                  ))}
                </div>
              )}
              {parts.body}
              {(source || actions) && (
                <div className="ci-card__actions">
                  {source && <span className={machineLabel}>{source}</span>}
                  {actions && (
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      {/* La clave reinicia la confirmación al pasar a otra tarjeta. */}
                      {onDelete && <DeleteButton key={`${loaded.kind}-${loaded.card.id}`} onDelete={() => onDelete(loaded)} dict={dict} />}
                      {onEdit && (
                        <Button type="button" onClick={() => onEdit(loaded)}>
                          {dict.edit}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <footer className="ci-card__foot">
              <span className="min-w-0 truncate">{parts.owner ?? ownerClass ?? kindLabel}</span>
              {detail && <span className="shrink-0 text-right">{detail}</span>}
            </footer>
          </article>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * La clase escrita en la hoja (el campo `class`, ya en el idioma de la página), para el pie de la carta. `undefined`
 * si está vacía.
 */
export function sheetClass(values: Readonly<Record<string, unknown>>): string | undefined {
  const text = values.class;
  return typeof text === "string" && text.trim() ? text.trim() : undefined;
}

/** «Eliminar», y en el lugar la confirmación. */
function DeleteButton({ onDelete, dict }: { onDelete: () => Promise<string | null>; dict: CardsDict }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDeleting] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!confirming) {
    return (
      <Button type="button" variant="ghost" onClick={() => setConfirming(true)}>
        {dict.delete}
      </Button>
    );
  }
  return (
    <div role="group" aria-label={dict.delete} className="flex flex-wrap items-center gap-2">
      {error && (
        <p role="alert" className="m-0 text-[15px] text-oxblood">
          {error}
        </p>
      )}
      <Button
        type="button"
        variant="destructive"
        disabled={deleting}
        onClick={() =>
          startDeleting(async () => {
            setError(await onDelete());
          })
        }
      >
        {deleting ? dict.working : dict.confirm}
      </Button>
      <Button type="button" variant="ghost" disabled={deleting} onClick={() => setConfirming(false)}>
        {dict.cancel}
      </Button>
    </div>
  );
}

/**
 * La tarjeta de `target`: `undefined` mientras llega, `null` si no se pudo leer. `load` va en un ref: quien lo pasa
 * puede crear una función nueva en cada render sin que se vuelva a pedir.
 */
function useLoadedCard(target: CardTarget | null, load: CardLoader): ViewedCard | null | undefined {
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });
  const [result, setResult] = useState<{ target: CardTarget; viewed: ViewedCard | null } | null>(null);

  useEffect(() => {
    if (!target || target.card) return;
    let live = true;
    loader.current(target.kind, target.id)
      .catch(() => null)
      .then((card) => {
        if (live) setResult({ target, viewed: card && withKind(target.kind, card) });
      });
    return () => {
      live = false;
    };
  }, [target]);

  if (!target) return undefined;
  if (target.card) return withKind(target.kind, target.card);
  return result?.target === target ? result.viewed : undefined;
}

/** La tarjeta que el cargador trajo para `kind`: la API de ese tipo devuelve una tarjeta de ese tipo. */
const withKind = (kind: CardKind, card: AnyCard) => ({ kind, card }) as ViewedCard;

/** El tipo, mientras la tarjeta llega. */
const KIND_LABEL: Record<CardKind, (dict: CardsDict) => string> = {
  spell: (d) => d.spell,
  feat: (d) => d.feat,
  herb: (d) => d.herb,
  forge: (d) => d.forge.kind,
};

/** «Veneno ingerido» o «Poción»: la categoría, con el tipo si es un veneno. */
export function herbKindText(card: Pick<HerbCard, "category" | "poison_type">, dict: CardsDict): string {
  const type = card.poison_type && dict.poisonTypes[card.poison_type as keyof CardsDict["poisonTypes"]];
  if (card.category === "poison" && type) return dict.poisonEyebrow.replace("{type}", type);
  return dict.herbCategories[card.category as keyof CardsDict["herbCategories"]] ?? card.category;
}

/**
 * El tomo y lo que es dentro de él, para los dos lados del pie: «Conjuro» y «Nivel 3 · Evocación» (o «Truco ·
 * Ilusión»), «Dote» y «General», «Herbolario» y «Veneno ingerido», «Forja» y «Objeto maravilloso, raro».
 */
function typeParts(viewed: ViewedCard, dict: CardsDict): [string, string] {
  switch (viewed.kind) {
    case "spell":
      return [dict.spell, spellDetail(viewed.card, dict)];
    case "feat":
      return [dict.feat, dict.categories[viewed.card.category as keyof CardsDict["categories"]] ?? viewed.card.category];
    case "herb":
      return [dict.herb, herbKindText(viewed.card, dict)];
    case "forge":
      return [dict.forge.kind, kindLine(viewed.card, dict.forge)];
    default:
      return unknownKind(viewed);
  }
}

/** «Nivel 3 · Evocación» o «Truco · Ilusión». Sin escuela (un conjuro escrito a mano en la hoja), solo el nivel. */
export function spellDetail({ level, school }: Pick<SpellCard, "level" | "school">, dict: CardsDict): string {
  const levelText = level === 0 ? dict.cantrip : dict.levelN.replace("{n}", String(level));
  if (!school) return levelText;
  return `${levelText} · ${dict.schools[school as keyof CardsDict["schools"]] ?? school}`;
}

/**
 * De dónde sale: «Mi tarjeta», «Comunidad» (publicada por otro), «SRD», o nada si es la tarjeta privada de otro (la
 * del dueño, en una hoja compartida). Las
 * tarjetas de usuario guardan `source = "homebrew"` (`CARD_SOURCE` de la API).
 */
function origin(viewed: ViewedCard, dict: CardsDict): string | null {
  if (viewed.card.mine) return dict.mine;
  if (viewed.card.published) return dict.community;
  return viewed.card.source === "homebrew" ? null : "SRD";
}

/** Una casilla de la grilla. `wide` cruza las dos columnas; `mark`, un rombo debajo del valor (concentración). */
export interface Stat {
  label: string;
  text: string;
  wide?: boolean;
  mark?: string;
}

/**
 * Qué casillas cruzan las dos columnas: las `wide`, y la que quedaría sola en su fila (antes de una ancha o al final),
 * así la grilla nunca deja un hueco del color del marco.
 */
export function withSpans(stats: Stat[]): { stat: Stat; wide: boolean }[] {
  let column = 0;
  return stats.map((stat, i) => {
    const next = stats[i + 1];
    const wide = Boolean(stat.wide) || (column === 0 && (!next || Boolean(next.wide)));
    column = wide ? 0 : (column + 1) % 2;
    return { stat, wide };
  });
}

/**
 * Lo que va en cada lugar de la carta. Cada tipo arma sus partes y el marco las acomoda: así las cuatro cartas
 * comparten la misma forma.
 */
export interface CardParts {
  /** Junto al título, fuera de `DialogTitle` (el nombre del diálogo sigue siendo el de la tarjeta): «Ritual». */
  titleMark?: string;
  stats: Stat[];
  /** La banda entre las casillas y el texto: el material, el requisito o la sintonización. */
  band?: string;
  /** Rombos arriba del texto: «Se puede elegir más de una vez», «Desventaja en Sigilo». */
  marks?: string[];
  body: ReactNode;
  /** El lado izquierdo del pie, si no es la clase del personaje ni el tomo: las clases de un conjuro. */
  owner?: string;
}

/** Las partes de la carta, según su tipo. */
function cardParts(viewed: ViewedCard, locale: Locale, dict: CardsDict, ownerClass: string | undefined): CardParts {
  switch (viewed.kind) {
    case "spell":
      return spellParts(viewed.card, locale, dict, ownerClass);
    case "feat":
      return featParts(viewed.card, dict);
    case "herb":
      return herbParts(viewed.card, locale, dict);
    case "forge":
      return forgeParts(viewed.card, locale, dict.forge);
    default:
      return unknownKind(viewed);
  }
}

/** Lo que la SRD todavía no trae (`null`) se ve como una raya, no como "no tiene". */
const NOT_LOADED = "—";

/**
 * «V, S, M». El material va aparte, en la banda. Si la SRD no trae V o S (`null`), la raya: «M» solo diría que no
 * lleva los otros, y Bola de fuego es V, S, M.
 */
function components(card: SpellCard): string {
  if (card.verbal === null || card.somatic === null) return NOT_LOADED;
  return [card.verbal && "V", card.somatic && "S", card.material && "M"].filter(Boolean).join(", ") || NOT_LOADED;
}

/** Si `text` ya nombra `word`, sin distinguir mayúsculas ni acentos. */
const mentions = (text: string | null, word: string) => {
  const plain = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return text !== null && plain(text).includes(plain(word));
};

/** Un rombo lleno, del color del marco, con su rótulo: concentración, ritual, «se puede elegir más de una vez». */
export function Mark({ children, small = false }: { children: ReactNode; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 text-ink ${small ? "mt-0.5 flex justify-center text-[14px] italic" : "text-[15px]"}`}>
      <span aria-hidden="true" className={`shrink-0 rotate-45 bg-(--frame) ${small ? "size-1.5" : "size-2"}`} />
      {children}
    </span>
  );
}

/** Un párrafo suelto del texto (a niveles superiores), que respeta los saltos de línea de la tarjeta. */
const Prose = ({ children }: { children: ReactNode }) => <p className="m-0 whitespace-pre-line text-pretty">{children}</p>;

/** Las partes de la carta de un conjuro (también las usa el mazo para imprimir, `characters/spell-deck.tsx`). */
export function spellParts(card: SpellCard, locale: Locale, dict: CardsDict, ownerClass: string | undefined): CardParts {
  const classes = card.classes.map((c) => CLASSES[c as keyof typeof CLASSES]?.name[locale] ?? c).join(" · ");
  return {
    titleMark: card.ritual ? dict.ritual : undefined,
    stats: [
      { label: dict.castingTime, text: card.casting_time || NOT_LOADED },
      { label: dict.range, text: card.range || NOT_LOADED },
      { label: dict.components, text: components(card) },
      {
        label: dict.duration,
        text: card.duration || NOT_LOADED,
        // La duración de la SRD ya dice «Concentración, hasta 1 minuto»: el rombo va solo si no lo dice.
        mark: card.concentration && !mentions(card.duration, dict.concentration) ? dict.concentration : undefined,
      },
    ],
    band: card.material && card.material_text ? card.material_text : undefined,
    owner: ownerClass ?? (classes || undefined),
    body: (
      <>
        <RichText text={card.description} />
        {card.higher_levels && (
          <Prose>
            {/* Como en el libro: el encabezado corrido, en negrita itálica, abre el párrafo. */}
            <strong className="italic">{dict.higherLevels}.</strong> {card.higher_levels}
          </Prose>
        )}
        {/* Si el pie lleva la clase del personaje, las del conjuro quedan acá. */}
        {ownerClass && classes && (
          <p className="m-0 text-[14px] text-ink-soft">
            <span className={machineLabel}>{dict.classes}</span> {classes}
          </p>
        )}
      </>
    ),
  };
}

function featParts(card: FeatCard, dict: CardsDict): CardParts {
  return {
    stats: [],
    band: card.prerequisite ? `${dict.prerequisite}: ${card.prerequisite}` : undefined,
    marks: card.repeatable ? [dict.repeatable] : [],
    body: <RichText text={card.description} />,
  };
}

/** «150 po», con los miles como se escriben en cada idioma. */
export const costText = (cost: number, locale: Locale, dict: CardsDict) => dict.costValue.replace("{n}", cost.toLocaleString(locale));

function herbParts(card: HerbCard, locale: Locale, dict: CardsDict): CardParts {
  const rarity = card.rarity && (dict.rarities[card.rarity as keyof CardsDict["rarities"]] ?? card.rarity);
  const stats: Stat[] = [];
  if (card.cost_gp !== null) stats.push({ label: dict.cost, text: costText(card.cost_gp, locale, dict) });
  if (rarity) stats.push({ label: dict.rarity, text: rarity });
  return { stats, body: <RichText text={card.description} /> };
}

/**
 * Un objeto de la Forja (`docs/specs/forge.md`): los datos de su categoría en casillas, en las unidades del idioma
 * (`forge-format.ts`), y la descripción con sus tablas y viñetas.
 *
 * - Arma: daño y tipo, dominio, propiedades (con alcance, munición y daño a dos manos), precio y peso.
 * - Armadura: CA, Fuerza, lo que tarda ponerse y quitarse (sale de la sección), sigilo con desventaja, precio y peso.
 * - Mágico: la rareza va en el pie (`kindLine`); la sintonización, en la banda; acá, el objeto base, y precio y peso
 *   si los tiene.
 * - Baratija y objeto no mágico: precio, peso y descripción.
 */
function forgeParts(card: ForgeCard, locale: Locale, t: ForgeDict): CardParts {
  const weapon = card.category === "weapon" && isWeaponStats(card.stats) ? card.stats : undefined;
  const armor = card.category === "armor" && isArmorStats(card.stats) ? card.stats : undefined;
  const mastery = weapon && masteryText(weapon, t);
  const donDoff = armor && donDoffText(card.section, t);
  const stats: Stat[] = [];
  if (weapon) {
    stats.push({ label: t.damage, text: damageText(weapon, locale, t) });
    if (mastery) stats.push({ label: t.mastery, text: mastery });
    stats.push({ label: t.properties, text: propertiesText(weapon, locale, t), wide: true });
  }
  if (armor) {
    stats.push({ label: card.section === "shield" ? t.acShield : t.ac, text: acText(card.section, armor.ac, t) });
    if (armor.strength) stats.push({ label: t.strength, text: String(armor.strength) });
    if (donDoff) stats.push({ label: t.donDoff, text: donDoff });
  }
  if (card.base_item) stats.push({ label: t.baseItem, text: card.base_item });
  if (card.cost_cp !== null) stats.push({ label: t.cost, text: forgeCostText(card.cost_cp, locale, t) });
  if (card.weight_lb !== null) stats.push({ label: t.weight, text: weightText(card.weight_lb, locale, t) });

  return {
    stats,
    band: card.attunement ? (card.attunement_by ? `${t.attunement} ${card.attunement_by}` : t.attunement) : undefined,
    marks: armor?.stealth_disadvantage ? [t.stealthDisadvantage] : [],
    body: card.description ? <RichText text={card.description} /> : null,
  };
}
