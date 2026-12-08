import type { CardKind } from "../../../../lib/cards";
import { featForm, type FeatDraft } from "./feat-form";
import { forgeForm, type ForgeDraft } from "./forge-form";
import { herbForm, type HerbDraft } from "./herb-form";
import type { CardFormSpec } from "./shared";
import { spellForm, type SpellDraft } from "./spell-form";

/**
 * El borrador de cada tipo. Si un tipo de `CARD_KINDS` (`lib/cards.ts`) no tiene entrada acá, `CARD_FORMS` no
 * compila.
 */
interface CardDrafts {
  spell: SpellDraft;
  feat: FeatDraft;
  herb: HerbDraft;
  forge: ForgeDraft;
}

/**
 * Los formularios de tarjeta, uno por tipo. Sumar un tipo es sumar su archivo en esta carpeta (borrador, conversión a
 * lo que va a la API y campos), su borrador en `CardDrafts` y su entrada acá.
 */
export const CARD_FORMS: { [K in CardKind]: CardFormSpec<K, CardDrafts[K]> } = {
  spell: spellForm,
  feat: featForm,
  herb: herbForm,
  forge: forgeForm,
};
