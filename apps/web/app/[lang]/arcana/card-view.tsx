"use client";

import type { Locale } from "@repo/i18n";
import { CLASSES } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Dialog, DialogContent, DialogTitle } from "@repo/ui/components/dialog";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { unknownKind, type AnyCard, type CardKind, type CardOf, type FeatCard, type HerbCard, type SpellCard } from "../../../lib/cards";
import { isArmorStats, isWeaponStats, type ForgeCard } from "../../../lib/forge";
import { WavyRule } from "../_compendium/decorations";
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
import { Cell, machineLabel } from "./card-parts";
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
  onClose: () => void;
  locale: Locale;
  dict: CardsDict;
}

/**
 * La tarjeta completa de un conjuro, una dote, una entrada del herbolario o un objeto de la Forja, para leerla
 * (`docs/specs/user-cards.md`, «Ver una tarjeta»). Se ve
 * como el editor: el nombre como título, rótulos de máquina y las mismas casillas, pero con el texto en lugar de los
 * campos.
 */
export function CardViewDialog({ target, load, onEdit, onDelete, onClose, locale, dict }: CardViewDialogProps) {
  // Lo último que se abrió sigue a la vista mientras el modal se cierra (la animación de salida).
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const loaded = useLoadedCard(shown, load);

  let title = shown?.name ?? dict.working;
  let body: ReactNode = (
    <p role="status" className="m-0 text-ink-soft">
      {dict.working}
    </p>
  );
  if (loaded === null) {
    body = (
      <p role="alert" className="m-0 text-oxblood">
        {dict.loadFailed}
      </p>
    );
  } else if (loaded) {
    title = loaded.card.name;
    body = cardBody(loaded, locale, dict);
  }

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={dict.close} className="max-w-2xl gap-0 p-0">
        {shown && (
          <article className="flex flex-col gap-5 px-[clamp(20px,4vw,36px)] pt-7 pb-6">
            <header className="flex flex-col gap-2 pr-10">
              <DialogTitle className="text-[clamp(28px,5vw,40px)]">{title}</DialogTitle>
              {/* La línea de tipo va debajo del nombre, como en el libro («Evocación de nivel 3»). */}
              <p className="typed-label m-0 text-oxblood">{loaded ? typeLine(loaded, dict) : KIND_LABEL[shown.kind](dict)}</p>
            </header>
            <WavyRule />
            {body}
            {loaded && (origin(loaded, dict) || (onEdit && loaded.card.mine)) && (
              <footer className="flex flex-wrap items-center gap-3 pt-1">
                <span className={machineLabel}>{origin(loaded, dict)}</span>
                {loaded.card.mine && (onEdit || onDelete) && (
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
              </footer>
            )}
          </article>
        )}
      </DialogContent>
    </Dialog>
  );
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

/** El cuerpo de la tarjeta, según su tipo. */
function cardBody(viewed: ViewedCard, locale: Locale, dict: CardsDict): ReactNode {
  switch (viewed.kind) {
    case "spell":
      return <SpellBody card={viewed.card} locale={locale} dict={dict} />;
    case "feat":
      return <FeatBody card={viewed.card} dict={dict} />;
    case "herb":
      return <HerbBody card={viewed.card} locale={locale} dict={dict} />;
    case "forge":
      return <ForgeBody card={viewed.card} locale={locale} t={dict.forge} />;
    default:
      return unknownKind(viewed);
  }
}

/** «Veneno ingerido» o «Poción»: la categoría, con el tipo si es un veneno. */
export function herbKindText(card: Pick<HerbCard, "category" | "poison_type">, dict: CardsDict): string {
  const type = card.poison_type && dict.poisonTypes[card.poison_type as keyof CardsDict["poisonTypes"]];
  if (card.category === "poison" && type) return dict.poisonEyebrow.replace("{type}", type);
  return dict.herbCategories[card.category as keyof CardsDict["herbCategories"]] ?? card.category;
}

/**
 * «Nivel 3 · Evocación», «Truco · Ilusión», «Dote · General», «Herbolario · Veneno ingerido» o «Forja · Objeto
 * maravilloso, raro».
 */
function typeLine(viewed: ViewedCard, dict: CardsDict): string {
  switch (viewed.kind) {
    case "spell": {
      const { level, school } = viewed.card;
      const levelText = level === 0 ? dict.cantrip : dict.levelN.replace("{n}", String(level));
      return `${levelText} · ${dict.schools[school as keyof CardsDict["schools"]] ?? school}`;
    }
    case "feat": {
      const category = dict.categories[viewed.card.category as keyof CardsDict["categories"]] ?? viewed.card.category;
      return `${dict.feat} · ${category}`;
    }
    case "herb":
      return `${dict.herb} · ${herbKindText(viewed.card, dict)}`;
    case "forge":
      return `${dict.forge.kind} · ${kindLine(viewed.card, dict.forge)}`;
    default:
      return unknownKind(viewed);
  }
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

/** Lo que la SRD todavía no trae (`null`) se ve como una raya, no como "no tiene". */
const NOT_LOADED = "—";

/**
 * «V, S, M (una pizca de azufre)». Si la SRD no trae V o S (`null`), la raya: «M» solo diría que no lleva los otros,
 * y Bola de fuego es V, S, M.
 */
function components(card: SpellCard): string {
  if (card.verbal === null || card.somatic === null) return NOT_LOADED;
  const letters = [card.verbal && "V", card.somatic && "S", card.material && "M"].filter(Boolean).join(", ");
  if (!letters) return NOT_LOADED;
  return card.material && card.material_text ? `${letters} (${card.material_text})` : letters;
}

/** Un rombo lleno con su rótulo: concentración, ritual, «se puede elegir más de una vez». */
function Mark({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-[16px] text-ink">
      <span aria-hidden="true" className="size-2.5 shrink-0 rotate-45 bg-oxblood" />
      {children}
    </span>
  );
}

/** Un bloque de texto con su rótulo arriba (descripción, a niveles superiores). */
function Section({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {label && <h3 className={`${machineLabel} m-0 text-[12px]`}>{label}</h3>}
      <p className="m-0 text-[17px] leading-relaxed whitespace-pre-line text-pretty">{children}</p>
    </section>
  );
}

const cellText = "m-0 font-serif text-[17px] text-ink";

function SpellBody({ card, locale, dict }: { card: SpellCard; locale: Locale; dict: CardsDict }) {
  const classes = card.classes.map((c) => CLASSES[c as keyof typeof CLASSES]?.name[locale] ?? c);
  return (
    <>
      {/* Las cuatro casillas de la tarjeta, como en el libro y en el editor. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Cell label={dict.castingTime}>
          <p className={cellText}>{card.casting_time || NOT_LOADED}</p>
        </Cell>
        <Cell label={dict.range}>
          <p className={cellText}>{card.range || NOT_LOADED}</p>
        </Cell>
        <Cell label={dict.components}>
          <p className={cellText}>{components(card)}</p>
        </Cell>
        <Cell label={dict.duration}>
          <p className={cellText}>{card.duration || NOT_LOADED}</p>
        </Cell>
      </div>

      {(card.concentration || card.ritual) && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {card.concentration && <Mark>{dict.concentration}</Mark>}
          {card.ritual && <Mark>{dict.ritual}</Mark>}
        </div>
      )}

      <Section>{card.description}</Section>
      {card.higher_levels && <Section label={dict.higherLevels}>{card.higher_levels}</Section>}
      {classes.length > 0 && <Section label={dict.classes}>{classes.join(" · ")}</Section>}
    </>
  );
}

function FeatBody({ card, dict }: { card: FeatCard; dict: CardsDict }) {
  return (
    <>
      {card.prerequisite && (
        <Cell label={dict.prerequisite}>
          <p className={cellText}>{card.prerequisite}</p>
        </Cell>
      )}
      {card.repeatable && <Mark>{dict.repeatable}</Mark>}
      <Section>{card.description}</Section>
    </>
  );
}

/** «150 po», con los miles como se escriben en cada idioma. */
export const costText = (cost: number, locale: Locale, dict: CardsDict) => dict.costValue.replace("{n}", cost.toLocaleString(locale));

function HerbBody({ card, locale, dict }: { card: HerbCard; locale: Locale; dict: CardsDict }) {
  const rarity = card.rarity && (dict.rarities[card.rarity as keyof CardsDict["rarities"]] ?? card.rarity);
  return (
    <>
      {(card.cost_gp !== null || rarity) && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {card.cost_gp !== null && (
            <Cell label={dict.cost}>
              <p className={cellText}>{costText(card.cost_gp, locale, dict)}</p>
            </Cell>
          )}
          {rarity && (
            <Cell label={dict.rarity}>
              <p className={cellText}>{rarity}</p>
            </Cell>
          )}
        </div>
      )}
      <Section>{card.description}</Section>
    </>
  );
}

/**
 * Un objeto de la Forja (`docs/specs/forge.md`): los datos de su categoría en casillas, en las unidades del idioma
 * (`forge-format.ts`), y la descripción con sus tablas y viñetas.
 *
 * - Arma: daño y tipo, dominio, propiedades (con alcance, munición y daño a dos manos), precio y peso.
 * - Armadura: CA, Fuerza, lo que tarda ponerse y quitarse (sale de la sección), sigilo con desventaja, precio y peso.
 * - Mágico: la rareza va arriba (`kindLine`); acá, la sintonización, el objeto base, y precio y peso si los tiene.
 * - Baratija y objeto no mágico: precio, peso y descripción.
 */
function ForgeBody({ card, locale, t }: { card: ForgeCard; locale: Locale; t: ForgeDict }) {
  const weapon = card.category === "weapon" && isWeaponStats(card.stats) ? card.stats : undefined;
  const armor = card.category === "armor" && isArmorStats(card.stats) ? card.stats : undefined;
  const mastery = weapon && masteryText(weapon, t);
  const donDoff = armor && donDoffText(card.section, t);
  const cells: { label: string; text: string; wide?: boolean }[] = [];
  if (weapon) {
    cells.push({ label: t.damage, text: damageText(weapon, locale, t) });
    if (mastery) cells.push({ label: t.mastery, text: mastery });
    cells.push({ label: t.properties, text: propertiesText(weapon, locale, t), wide: true });
  }
  if (armor) {
    cells.push({ label: card.section === "shield" ? t.acShield : t.ac, text: acText(card.section, armor.ac, t) });
    if (armor.strength) cells.push({ label: t.strength, text: String(armor.strength) });
    if (donDoff) cells.push({ label: t.donDoff, text: donDoff });
  }
  if (card.base_item) cells.push({ label: t.baseItem, text: card.base_item });
  if (card.cost_cp !== null) cells.push({ label: t.cost, text: forgeCostText(card.cost_cp, locale, t) });
  if (card.weight_lb !== null) cells.push({ label: t.weight, text: weightText(card.weight_lb, locale, t) });
  const attunement = card.attunement && (card.attunement_by ? `${t.attunement} ${card.attunement_by}` : t.attunement);

  return (
    <>
      {cells.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {cells.map((c) => (
            <div key={c.label} className={c.wide ? "sm:col-span-2" : undefined}>
              <Cell label={c.label}>
                <p className={cellText}>{c.text}</p>
              </Cell>
            </div>
          ))}
        </div>
      )}
      {(attunement || armor?.stealth_disadvantage) && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {attunement && <Mark>{attunement}</Mark>}
          {armor?.stealth_disadvantage && <Mark>{t.stealthDisadvantage}</Mark>}
        </div>
      )}
      {card.description && <RichText text={card.description} />}
    </>
  );
}
