import { CLASSES } from "@repo/rules";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Textarea } from "@repo/ui/components/textarea";
import {
  CARD_LIMITS,
  SPELL_SCHOOLS,
  SPELLCASTING_CLASSES,
  type SpellCard,
  type SpellCardInput,
  type SpellcastingClass,
} from "../../../../lib/cards";
import { WavyRule } from "../../_compendium/decorations";
import { Cell } from "../card-parts";
import { cellInput, Diamond, oneOf, orNull, type CardFieldsProps, type CardFormSpec } from "./shared";

/** La tarjeta de un conjuro (`docs/specs/user-cards.md`). */

export type SpellDraft = Omit<SpellCardInput, "material_text" | "higher_levels"> & { material_text: string; higher_levels: string };

const isSchool = oneOf(SPELL_SCHOOLS);
const isCaster = oneOf(SPELLCASTING_CLASSES);

function spellDraft(name = "", card?: SpellCard): SpellDraft {
  return {
    name: card?.name ?? name,
    level: card?.level ?? 1,
    school: card && isSchool(card.school) ? card.school : "evocation",
    casting_time: card?.casting_time ?? "",
    range: card?.range ?? "",
    duration: card?.duration ?? "",
    verbal: card?.verbal ?? false,
    somatic: card?.somatic ?? false,
    material: card?.material ?? false,
    material_text: card?.material_text ?? "",
    concentration: card?.concentration ?? false,
    ritual: card?.ritual ?? false,
    description: card?.description ?? "",
    higher_levels: card?.higher_levels ?? "",
    classes: (card?.classes ?? []).filter(isCaster),
    published: card?.published ?? false,
  };
}

const spellInput = (d: SpellDraft): SpellCardInput => ({
  ...d,
  material_text: d.material ? orNull(d.material_text) : null,
  higher_levels: orNull(d.higher_levels),
});

function SpellFields({ id, draft, setDraft, dict, locale }: CardFieldsProps<SpellDraft>) {
  const set = <K extends keyof SpellDraft>(key: K, value: SpellDraft[K]) => setDraft({ ...draft, [key]: value });
  const toggleClass = (c: SpellcastingClass) =>
    set("classes", draft.classes.includes(c) ? draft.classes.filter((x) => x !== c) : [...draft.classes, c]);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-level`}>{dict.level}</Label>
          <NativeSelect id={`${id}-level`} value={String(draft.level)} onChange={(e) => set("level", Number(e.target.value))}>
            {Array.from({ length: 10 }, (_, n) => (
              <NativeSelectOption key={n} value={n}>
                {n === 0 ? dict.cantrip : dict.levelN.replace("{n}", String(n))}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-school`}>{dict.school}</Label>
          <NativeSelect id={`${id}-school`} value={draft.school} onChange={(e) => isSchool(e.target.value) && set("school", e.target.value)}>
            {SPELL_SCHOOLS.map((s) => (
              <NativeSelectOption key={s} value={s}>
                {dict.schools[s]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <WavyRule />

      {/* Las cuatro casillas de la tarjeta, como en el libro. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Cell label={dict.castingTime} htmlFor={`${id}-time`}>
          <input
            id={`${id}-time`}
            required
            maxLength={CARD_LIMITS.castingTime}
            value={draft.casting_time}
            onChange={(e) => set("casting_time", e.target.value)}
            placeholder={dict.castingTimePlaceholder}
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
        <Cell label={dict.range} htmlFor={`${id}-range`}>
          <input
            id={`${id}-range`}
            required
            maxLength={CARD_LIMITS.range}
            value={draft.range}
            onChange={(e) => set("range", e.target.value)}
            placeholder={dict.rangePlaceholder}
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
        <Cell label={dict.components}>
          <div role="group" aria-label={dict.components} className="flex flex-wrap gap-x-4 gap-y-1">
            <Diamond label={dict.verbal} checked={draft.verbal} onChange={(v) => set("verbal", v)} />
            <Diamond label={dict.somatic} checked={draft.somatic} onChange={(v) => set("somatic", v)} />
            <Diamond label={dict.material} checked={draft.material} onChange={(v) => set("material", v)} />
          </div>
          {draft.material && (
            <input
              aria-label={dict.materialText}
              maxLength={CARD_LIMITS.materialText}
              value={draft.material_text}
              onChange={(e) => set("material_text", e.target.value)}
              placeholder={dict.materialTextPlaceholder}
              autoComplete="off"
              className={`${cellInput} text-[15px] italic`}
            />
          )}
        </Cell>
        <Cell label={dict.duration} htmlFor={`${id}-duration`}>
          <input
            id={`${id}-duration`}
            required
            maxLength={CARD_LIMITS.duration}
            value={draft.duration}
            onChange={(e) => set("duration", e.target.value)}
            placeholder={dict.durationPlaceholder}
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Diamond label={dict.concentration} checked={draft.concentration} onChange={(v) => set("concentration", v)} />
        <Diamond label={dict.ritual} checked={draft.ritual} onChange={(v) => set("ritual", v)} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-description`}>{dict.description}</Label>
        <Textarea
          id={`${id}-description`}
          required
          rows={7}
          maxLength={CARD_LIMITS.spellDescription}
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          className="min-h-40 text-[17px] leading-relaxed"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-higher`}>
          {dict.higherLevels} <span className="font-normal tracking-normal normal-case">({dict.optional})</span>
        </Label>
        <Textarea
          id={`${id}-higher`}
          rows={2}
          maxLength={CARD_LIMITS.higherLevels}
          value={draft.higher_levels}
          onChange={(e) => set("higher_levels", e.target.value)}
          className="min-h-16 text-[17px] leading-relaxed"
        />
      </div>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 font-mono text-[12px] leading-none font-bold tracking-[0.16em] text-ink-medium uppercase">
          {dict.classes} <span className="font-normal tracking-normal normal-case">({dict.optional})</span>
        </legend>
        <div className="ci-chips">
          {SPELLCASTING_CLASSES.map((c) => (
            <button key={c} type="button" aria-pressed={draft.classes.includes(c)} onClick={() => toggleClass(c)} className="ci-chip">
              {CLASSES[c].name[locale]}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}

export const spellForm: CardFormSpec<"spell", SpellDraft> = {
  title: (dict, editing) => (editing ? dict.editSpell : dict.newSpell),
  goesToGear: false,
  draft: spellDraft,
  toInput: spellInput,
  Fields: SpellFields,
};
