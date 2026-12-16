"use client";

import type { Locale } from "@repo/i18n";
import type { SpellRef } from "@repo/rules";
import { readSharedSpell } from "../../arcana/actions";
import { PrintSpellsButton } from "../../characters/spell-deck";
import type { Dictionary } from "../../dictionaries";

/**
 * «Imprimir conjuros» en un link compartido: las tarjetas se leen por el token, así también salen las privadas del
 * dueño que el personaje usa.
 */
export function SharedSpellsButton({
  token,
  spells,
  ownerClass,
  name,
  locale,
  dict,
  cardsDict,
  siteName,
}: {
  token: string;
  spells: readonly SpellRef[];
  ownerClass?: string;
  name: string;
  locale: Locale;
  dict: Dictionary["characters"]["spellDeck"];
  cardsDict: Dictionary["cards"];
  siteName: string;
}) {
  if (spells.length === 0) return null;
  return (
    <PrintSpellsButton
      spells={() => spells}
      load={(id) => readSharedSpell(token, id, locale)}
      ownerClass={() => ownerClass}
      name={() => name}
      locale={locale}
      dict={dict}
      cardsDict={cardsDict}
      siteName={siteName}
    />
  );
}
