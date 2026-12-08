import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Textarea } from "@repo/ui/components/textarea";
import {
  CARD_LIMITS,
  HERB_CATEGORIES,
  POISON_TYPES,
  RARITIES,
  type HerbCard,
  type HerbCardInput,
  type PoisonType,
  type Rarity,
} from "../../../../lib/cards";
import { WavyRule } from "../../_compendium/decorations";
import { Cell } from "../card-parts";
import { cellInput, oneOf, type CardFieldsProps, type CardFormSpec } from "./shared";

/** Una entrada del herbolario (`docs/specs/herbarium.md`). */

/** El precio se escribe como texto: vacío es «sin precio». */
export type HerbDraft = Omit<HerbCardInput, "cost_gp" | "rarity" | "poison_type"> & {
  cost_gp: string;
  rarity: Rarity | "";
  poison_type: PoisonType | "";
};

const isHerbCategory = oneOf(HERB_CATEGORIES);
const isPoisonType = oneOf(POISON_TYPES);
const isRarity = oneOf(RARITIES);

function herbDraft(name = "", card?: HerbCard): HerbDraft {
  return {
    name: card?.name ?? name,
    category: card && isHerbCategory(card.category) ? card.category : "herb",
    cost_gp: card?.cost_gp == null ? "" : String(card.cost_gp),
    rarity: card?.rarity && isRarity(card.rarity) ? card.rarity : "",
    poison_type: card?.poison_type && isPoisonType(card.poison_type) ? card.poison_type : "",
    description: card?.description ?? "",
    published: card?.published ?? false,
  };
}

const herbInput = (d: HerbDraft): HerbCardInput => ({
  ...d,
  cost_gp: d.cost_gp.trim() ? Number(d.cost_gp) : null,
  rarity: d.rarity || null,
  // El tipo solo va en un veneno: la API rechaza otro (`HerbCardIn`).
  poison_type: d.category === "poison" ? d.poison_type || null : null,
});

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

function HerbFields({ id, draft, setDraft, dict }: CardFieldsProps<HerbDraft>) {
  const set = <K extends keyof HerbDraft>(key: K, value: HerbDraft[K]) => setDraft({ ...draft, [key]: value });
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-category`}>{dict.category}</Label>
          <NativeSelect
            id={`${id}-category`}
            value={draft.category}
            onChange={(e) => isHerbCategory(e.target.value) && set("category", e.target.value)}
          >
            {HERB_CATEGORIES.map((c) => (
              <NativeSelectOption key={c} value={c}>
                {dict.herbCategories[c]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {/* El tipo de veneno solo tiene sentido en un veneno (la API rechaza otro). */}
        {draft.category === "poison" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-poison-type`}>{dict.poisonType}</Label>
            <NativeSelect
              id={`${id}-poison-type`}
              value={draft.poison_type}
              onChange={(e) => set("poison_type", isPoisonType(e.target.value) ? e.target.value : "")}
            >
              <NativeSelectOption value="">{dict.noPoisonType}</NativeSelectOption>
              {POISON_TYPES.map((t) => (
                <NativeSelectOption key={t} value={t}>
                  {capitalize(dict.poisonTypes[t])}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>

      <WavyRule />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Cell label={dict.costLabel} htmlFor={`${id}-cost`}>
          <input
            id={`${id}-cost`}
            type="number"
            inputMode="numeric"
            min={0}
            max={CARD_LIMITS.costGp}
            step={1}
            value={draft.cost_gp}
            onChange={(e) => set("cost_gp", e.target.value)}
            placeholder="150"
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
        <Cell label={dict.rarity} htmlFor={`${id}-rarity`}>
          <select
            id={`${id}-rarity`}
            value={draft.rarity}
            onChange={(e) => set("rarity", isRarity(e.target.value) ? e.target.value : "")}
            className={`${cellInput} cursor-pointer`}
          >
            <option value="">{dict.noRarity}</option>
            {RARITIES.map((r) => (
              <option key={r} value={r}>
                {dict.rarities[r]}
              </option>
            ))}
          </select>
        </Cell>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-description`}>{dict.description}</Label>
        <Textarea
          id={`${id}-description`}
          required
          rows={7}
          maxLength={CARD_LIMITS.herbDescription}
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          className="min-h-40 text-[17px] leading-relaxed"
        />
      </div>
    </>
  );
}

export const herbForm: CardFormSpec<"herb", HerbDraft> = {
  title: (dict, editing) => (editing ? dict.editHerb : dict.newHerb),
  // Una entrada del herbolario va al equipo de la hoja por nombre.
  goesToGear: true,
  draft: herbDraft,
  toInput: herbInput,
  Fields: HerbFields,
};
