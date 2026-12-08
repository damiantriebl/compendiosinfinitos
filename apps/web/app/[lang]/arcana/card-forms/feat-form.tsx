import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Textarea } from "@repo/ui/components/textarea";
import { CARD_LIMITS, FEAT_CATEGORIES, type FeatCard, type FeatCardInput } from "../../../../lib/cards";
import { WavyRule } from "../../_compendium/decorations";
import { Cell } from "../card-parts";
import { cellInput, Diamond, oneOf, orNull, type CardFieldsProps, type CardFormSpec } from "./shared";

/** La tarjeta de una dote (`docs/specs/user-cards.md`). */

export type FeatDraft = Omit<FeatCardInput, "prerequisite"> & { prerequisite: string };

const isCategory = oneOf(FEAT_CATEGORIES);

function featDraft(name = "", card?: FeatCard): FeatDraft {
  return {
    name: card?.name ?? name,
    category: card && isCategory(card.category) ? card.category : "general",
    prerequisite: card?.prerequisite ?? "",
    repeatable: card?.repeatable ?? false,
    description: card?.description ?? "",
    published: card?.published ?? false,
  };
}

const featInput = (d: FeatDraft): FeatCardInput => ({ ...d, prerequisite: orNull(d.prerequisite) });

function FeatFields({ id, draft, setDraft, dict }: CardFieldsProps<FeatDraft>) {
  const set = <K extends keyof FeatDraft>(key: K, value: FeatDraft[K]) => setDraft({ ...draft, [key]: value });
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-category`}>{dict.category}</Label>
          <NativeSelect
            id={`${id}-category`}
            value={draft.category}
            onChange={(e) => isCategory(e.target.value) && set("category", e.target.value)}
          >
            {FEAT_CATEGORIES.map((c) => (
              <NativeSelectOption key={c} value={c}>
                {dict.categories[c]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Cell label={dict.prerequisite} htmlFor={`${id}-prerequisite`}>
          <input
            id={`${id}-prerequisite`}
            maxLength={CARD_LIMITS.prerequisite}
            value={draft.prerequisite}
            onChange={(e) => set("prerequisite", e.target.value)}
            placeholder={dict.prerequisitePlaceholder}
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
      </div>

      <WavyRule />

      <Diamond label={dict.repeatable} checked={draft.repeatable} onChange={(v) => set("repeatable", v)} />

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-description`}>{dict.description}</Label>
        <Textarea
          id={`${id}-description`}
          required
          rows={7}
          maxLength={CARD_LIMITS.featDescription}
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          className="min-h-40 text-[17px] leading-relaxed"
        />
      </div>
    </>
  );
}

export const featForm: CardFormSpec<"feat", FeatDraft> = {
  title: (dict, editing) => (editing ? dict.editFeat : dict.newFeat),
  goesToGear: false,
  draft: featDraft,
  toInput: featInput,
  Fields: FeatFields,
};
