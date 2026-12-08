"use client";

import { href, type Locale } from "@repo/i18n";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@repo/ui/components/dialog";
import { Label } from "@repo/ui/components/label";
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { CARD_LIMITS, GEAR_SEPARATORS, type CardInputOf, type CardKind, type CardOf } from "../../../lib/cards";
import { saveCard, type CardSaveResult } from "./actions";
import { CARD_FORMS } from "./card-forms/registry";
import { Diamond, type CardPreset, type CardsDict, type DraftBase } from "./card-forms/shared";

export type SavedCard = Extract<CardSaveResult, { ok: true }>;

/** Qué abrir de un tipo: una tarjeta nueva (con el nombre ya escrito, si vino del buscador) o una para editar. */
type KindRequest<K extends CardKind> = { kind: K; name?: string; card?: CardOf<K> };

/** Qué abrir: `{ kind: "spell"; name?; card?: SpellCard } | { kind: "feat"; … } | …`. */
export type CardRequest = { [K in CardKind]: KindRequest<K> }[CardKind];

interface CardDialogProps {
  /** `null` cierra el modal. */
  request: CardRequest | null;
  /**
   * Lo que ya se sabe de una tarjeta nueva: la categoría de la pestaña de la Forja, o lo que buscaba la hoja
   * (`{ category: "armor", sections: ["light", "medium", "heavy"] }`). Lo lee el formulario del tipo
   * (`CardFormSpec.draft`); al editar una tarjeta no se usa.
   */
  preset?: CardPreset;
  locale: Locale;
  dict: CardsDict;
  /** Sin sesión el modal no muestra la tarjeta: invita a ingresar (guardar daría 401 y se perdería lo escrito). */
  signedIn: boolean;
  onSaved: (saved: SavedCard) => void;
  onClose: () => void;
}

/**
 * El modal de una tarjeta de conjuro, de dote o del herbolario (`docs/specs/user-cards.md`, `docs/specs/herbarium.md`). La edición es la tarjeta misma: el
 * nombre como título, rótulos en mayúsculas de máquina y las casillas de tiempo, alcance, componentes y duración.
 * Los campos de cada tipo están en `card-forms/` (`CARD_FORMS`).
 */
export function CardDialog({ request, preset, locale, dict, signedIn, onSaved, onClose }: CardDialogProps) {
  // Lo último que se abrió sigue a la vista mientras el modal se cierra (la animación de salida).
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={dict.close} className="max-w-2xl gap-0 p-0">
        {shown &&
          (signedIn ? (
            // Una tarjeta nueva por pedido: el formulario arranca de cero.
            <CardForm
              key={requestKey(shown, preset)}
              request={shown}
              preset={preset}
              locale={locale}
              dict={dict}
              onSaved={onSaved}
              onCancel={onClose}
            />
          ) : (
            <SignInPrompt locale={locale} dict={dict} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

const requestKey = (r: CardRequest, preset: CardPreset | undefined) =>
  `${r.kind}:${r.card?.id ?? "new"}:${r.name ?? ""}:${preset ? JSON.stringify(preset) : ""}`;

function SignInPrompt({ locale, dict }: { locale: Locale; dict: CardsDict }) {
  return (
    <div className="flex flex-col items-start gap-4 px-7 py-8">
      <DialogTitle>{dict.signInTitle}</DialogTitle>
      <DialogDescription>{dict.signInText}</DialogDescription>
      <Link href={href(locale, "/sign-in")} className={buttonVariants()}>
        {dict.signIn}
      </Link>
    </div>
  );
}

/* ---------------------------------------------------------------- formulario */

interface CardFormProps<K extends CardKind> {
  request: KindRequest<K>;
  preset: CardPreset | undefined;
  locale: Locale;
  dict: CardsDict;
  onSaved: (saved: SavedCard) => void;
  onCancel: () => void;
}

/**
 * Lo común de toda tarjeta: el nombre, «Publicar», el error y los botones. El borrador, lo que se manda a la API y
 * los campos del medio son del formulario del tipo (`CARD_FORMS[kind]`).
 */
function CardForm<K extends CardKind>({ request, preset, locale, dict, onSaved, onCancel }: CardFormProps<K>) {
  const id = useId();
  const editing = request.card !== undefined;
  const spec = CARD_FORMS[request.kind];
  const [draft, setDraft] = useState(() => spec.draft(request.name, request.card, preset));
  const setCommon = (change: Partial<DraftBase>) => setDraft({ ...draft, ...change });

  // Lo escrito viaja en el pedido: el formulario se guarda tal como estaba al apretar «Guardar».
  const [error, submit, pending] = useActionState(
    async (_previous: string | null, { input, invalid }: { input: CardInputOf<K>; invalid: string | null }) => {
      // Una coma partiría la entrada en dos en el equipo de la hoja: se avisa antes de que la API la rechace.
      if (spec.goesToGear && GEAR_SEPARATORS.test(input.name)) return dict.nameSeparators;
      if (invalid) return invalid;
      const result = await saveCard(request.kind, input, locale, request.card?.id);
      if (!result.ok) return result.error;
      onSaved(result);
      return null;
    },
    null,
  );

  return (
    <form action={() => submit({ input: spec.toInput(draft), invalid: spec.validate?.(draft, dict) ?? null })} className="flex flex-col gap-5 px-[clamp(20px,4vw,36px)] pt-7 pb-6">
      <DialogTitle className="typed-label m-0 pr-10 font-mono text-[15px] normal-case text-oxblood">{spec.title(dict, editing)}</DialogTitle>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>{dict.name}</Label>
        <input
          id={`${id}-name`}
          required
          maxLength={CARD_LIMITS.name}
          value={draft.name}
          onChange={(e) => setCommon({ name: e.target.value })}
          autoComplete="off"
          // El nombre es el título de la tarjeta: Bodoni grande sobre una línea, como en el libro.
          className="display w-full border-0 border-b border-sepia bg-transparent px-0 py-1 text-[clamp(28px,5vw,40px)] leading-[1.1] text-ink uppercase outline-none placeholder:text-ink-soft/50 focus-visible:border-oxblood"
        />
      </div>

      <spec.Fields id={id} draft={draft} setDraft={setDraft} dict={dict} locale={locale} />

      <div className="flex flex-col gap-1 border-t border-ink/15 pt-4">
        <Diamond label={dict.publish} checked={draft.published} onChange={(published) => setCommon({ published })} />
        <p className="m-0 text-[14px] text-ink-soft">{dict.publishHint}</p>
      </div>

      {error && (
        <p role="alert" className="m-0 text-oxblood">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {dict.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? dict.saving : dict.save}
        </Button>
      </div>
    </form>
  );
}
