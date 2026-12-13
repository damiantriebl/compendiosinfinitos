"use client";

import { href, type Locale } from "@repo/i18n";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import Link from "next/link";
import { useId, useState, useTransition } from "react";
import type { Dictionary } from "../dictionaries";
import { deleteItem, publishItem, shareItem, unpublishItem, unshareItem } from "./actions";
import type { LibraryKind } from "../../../lib/library";

interface ItemActionsProps {
  kind: LibraryKind;
  id: string;
  title: string;
  shared: boolean;
  /** Se puede compartir por link (los personajes; las tarjetas sueltas, todavía no). */
  shareable?: boolean;
  /**
   * Solo personajes: si aparece en los «personajes parecidos» de otros usuarios. `undefined` = no se puede publicar
   * (las tarjetas se publican desde su tomo).
   */
  published?: boolean;
  /** Página para abrir la creación, ya con el idioma: `/es/personajes/{id}`. */
  openHref: string;
  locale: Locale;
  dict: Dictionary["library"];
}

/**
 * Abrir, compartir, dejar de compartir y eliminar. Después de cada acción la Server Action llama a `refresh()` y la
 * lista se vuelve a leer en el servidor: el estado de "Compartido" sale de la base, no de acá.
 */
export function ItemActions({ kind, id, title, shared, shareable = true, published, openHref, locale, dict }: ItemActionsProps) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const linkId = useId();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: () => void) {
    setStatus(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setStatus(result.error);
        return;
      }
      done?.();
    });
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setStatus(dict.copied);
    } catch {
      // Sin permiso de portapapeles el link queda a la vista para copiarlo a mano.
      setStatus(null);
    }
  }

  function share() {
    setStatus(null);
    startTransition(async () => {
      const result = await shareItem(kind, id, locale);
      if (!result.ok) {
        setStatus(result.error);
        return;
      }
      const url = `${window.location.origin}${href(locale, `/shared/${result.token}`)}`;
      setLink(url);
      await copy(url);
    });
  }

  if (confirming) {
    return (
      <div className="flex w-full flex-col gap-3" role="group" aria-label={dict.delete}>
        <p className="m-0 text-[17px]">{dict.confirmDelete.replace("{name}", title)}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="destructive" size="sm" disabled={pending} onClick={() => run(() => deleteItem(kind, id, locale))}>
            {pending ? dict.working : dict.confirm}
          </Button>
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(false)}>
            {dict.cancel}
          </Button>
        </div>
        <p role="status" className="m-0 min-h-[1lh] text-[15px] text-oxblood">
          {status}
        </p>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={openHref} className={buttonVariants({ size: "sm" })}>
          {dict.open}
        </Link>
        {shareable && (
          <Button variant="outline" size="sm" disabled={pending} onClick={share}>
            {shared ? dict.copy : dict.share}
          </Button>
        )}
        {shareable && shared && (
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => unshareItem(kind, id, locale), () => setLink(null))}>
            {dict.unshare}
          </Button>
        )}
        {/* Publicar crea el link si no había; despublicar lo deja andando. Dejar de compartir también despublica. */}
        {published !== undefined && (
          <Button
            variant={published ? "ghost" : "outline"}
            size="sm"
            disabled={pending}
            aria-pressed={published}
            onClick={() => run(() => (published ? unpublishItem : publishItem)(kind, id, locale))}
          >
            {published ? dict.unpublish : dict.publish}
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(true)}>
          {dict.delete}
        </Button>
      </div>
      {link && shared && (
        <div className="flex w-full flex-col gap-1.5">
          <label htmlFor={linkId} className="sr-only">
            {dict.shareLink}
          </label>
          <Input id={linkId} readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="text-[15px]" />
          <p className="m-0 text-[15px] text-ink-soft">{dict.shareHint}</p>
        </div>
      )}
      {published && <p className="m-0 text-[15px] text-ink-soft">{dict.publishHint}</p>}
      <p role="status" className="m-0 min-h-[1lh] text-[15px] text-ink-soft">
        {pending ? dict.working : status}
      </p>
    </div>
  );
}
