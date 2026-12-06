"use client";

import { HTML_LANG, href, type Locale } from "@repo/i18n";
import { Button } from "@repo/ui/components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import type { FeatCard, SpellCard } from "../../../lib/cards";
import type { LibraryItem } from "../../../lib/library";
import type { Dictionary } from "../dictionaries";
import { deleteItem } from "../library/actions";
import { readCard } from "./actions";
import { CardDialog, type CardRequest } from "./card-editor";

type CardsDict = Dictionary["cards"];
export type SpellItem = Extract<LibraryItem, { kind: "spell" }>;
export type FeatItem = Extract<LibraryItem, { kind: "feat" }>;
type CardItem = SpellItem | FeatItem;

interface ArcanaShelfProps {
  spells: SpellItem[];
  feats: FeatItem[];
  /** Cuántas se piden de cada tipo: si llegan todas, puede haber más. */
  shown: number;
  /** La tarjeta que pidió `?editar=`, ya leída en el servidor. */
  initial: CardRequest | null;
  locale: Locale;
  dict: CardsDict;
}

/**
 * Las tarjetas del usuario, conjuros y dotes, con «Nuevo» y la edición en el modal. Después de guardar o borrar se
 * vuelve a leer la lista en el servidor.
 */
export function ArcanaShelf({ spells, feats, shown, initial, locale, dict }: ArcanaShelfProps) {
  const router = useRouter();
  const [request, setRequest] = useState<CardRequest | null>(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [opening, startOpening] = useTransition();
  // Vino de `?editar=`: al cerrar se saca el parámetro, para que recargar no la vuelva a abrir.
  const fromUrl = useRef(initial !== null);

  function close() {
    setRequest(null);
    if (fromUrl.current) {
      fromUrl.current = false;
      router.replace(href(locale, "/arcana"), { scroll: false });
    }
  }

  function edit(item: CardItem) {
    setStatus(null);
    startOpening(async () => {
      const card = await readCard(item.kind, item.id, locale);
      if (!card) {
        setStatus(dict.loadFailed);
        return;
      }
      setRequest(item.kind === "spell" ? { kind: "spell", card: card as SpellCard } : { kind: "feat", card: card as FeatCard });
    });
  }

  return (
    <>
      <p role="status" className="m-0 min-h-[1lh] text-oxblood">
        {opening ? dict.working : status}
      </p>
      <Shelf
        title={dict.spells}
        newLabel={dict.newSpell}
        empty={dict.emptySpells}
        items={spells}
        shown={shown}
        onNew={() => setRequest({ kind: "spell" })}
        onEdit={edit}
        busy={opening}
        locale={locale}
        dict={dict}
      />
      <Shelf
        title={dict.feats}
        newLabel={dict.newFeat}
        empty={dict.emptyFeats}
        items={feats}
        shown={shown}
        onNew={() => setRequest({ kind: "feat" })}
        onEdit={edit}
        busy={opening}
        locale={locale}
        dict={dict}
      />
      <CardDialog
        request={request}
        locale={locale}
        dict={dict}
        signedIn
        onSaved={() => {
          close();
          router.refresh();
        }}
        onClose={close}
      />
    </>
  );
}

function Shelf({
  title,
  newLabel,
  empty,
  items,
  shown,
  onNew,
  onEdit,
  busy,
  locale,
  dict,
}: {
  title: string;
  newLabel: string;
  empty: string;
  items: CardItem[];
  shown: number;
  onNew: () => void;
  onEdit: (item: CardItem) => void;
  busy: boolean;
  locale: Locale;
  dict: CardsDict;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mb-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 id={headingId} className="display ci-h2 m-0">
          {title}
        </h2>
        <Button onClick={onNew}>+ {newLabel}</Button>
      </div>
      {items.length === 0 ? (
        <p className="m-0 text-[19px] text-ink-soft">{empty}</p>
      ) : (
        <>
          <ul className="m-0 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-7 p-0">
            {items.map((item) => (
              <CardTile key={`${item.kind}:${item.id}`} item={item} onEdit={() => onEdit(item)} busy={busy} locale={locale} dict={dict} />
            ))}
          </ul>
          {items.length >= shown && <p className="mono-caps mt-4 text-ink-soft">{dict.shown.replace("{n}", String(shown))}</p>}
        </>
      )}
    </section>
  );
}

/** «Nivel 2 · Evocación», «Truco · Ilusión» u «Origen». */
function describe(item: CardItem, dict: CardsDict): string {
  if (item.kind === "spell") {
    const level = item.details.level === 0 ? dict.cantrip : dict.levelN.replace("{n}", String(item.details.level));
    return `${level} · ${dict.schools[item.details.school as keyof CardsDict["schools"]] ?? item.details.school}`;
  }
  return dict.categories[item.details.category as keyof CardsDict["categories"]] ?? item.details.category;
}

function CardTile({
  item,
  onEdit,
  busy,
  locale,
  dict,
}: {
  item: CardItem;
  onEdit: () => void;
  busy: boolean;
  locale: Locale;
  dict: CardsDict;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDeleting] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const updated = new Intl.DateTimeFormat(HTML_LANG[locale], { dateStyle: "medium" }).format(new Date(item.updated_at));

  function remove() {
    setError(null);
    startDeleting(async () => {
      // La API reemplaza la tarjeta por una copia en los personajes que la usan, y `deleteItem` relee la lista.
      const result = await deleteItem(item.kind, String(item.id), locale);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <li className="list-none">
      <Card className="h-full px-6 pt-7 pb-5">
        <CardHeader className="flex-1">
          <span className="eyebrow text-ink-soft">{item.kind === "spell" ? dict.spell : dict.feat}</span>
          <CardTitle className="text-[26px]">{item.title}</CardTitle>
          <CardDescription>{describe(item, dict)}</CardDescription>
          <p className="mono-caps m-0 text-ink-soft">{dict.updated.replace("{date}", updated)}</p>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-3 pt-4">
          {confirming ? (
            <div className="flex w-full flex-col gap-3" role="group" aria-label={dict.delete}>
              <p className="m-0 text-[17px]">{dict.confirmDelete.replace("{name}", item.title)}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" size="sm" disabled={deleting} onClick={remove}>
                  {deleting ? dict.working : dict.confirm}
                </Button>
                <Button variant="ghost" size="sm" disabled={deleting} onClick={() => setConfirming(false)}>
                  {dict.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={onEdit}>
                {dict.edit}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                {dict.delete}
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="m-0 text-[15px] text-oxblood">
              {error}
            </p>
          )}
        </CardFooter>
      </Card>
    </li>
  );
}
