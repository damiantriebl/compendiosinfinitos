"use client";

import { href, type Locale } from "@repo/i18n";
import { CLASSES } from "@repo/rules";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@repo/ui/components/dialog";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Textarea } from "@repo/ui/components/textarea";
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import {
  CARD_LIMITS,
  FEAT_CATEGORIES,
  GEAR_SEPARATORS,
  HERB_CATEGORIES,
  POISON_TYPES,
  RARITIES,
  SPELL_SCHOOLS,
  SPELLCASTING_CLASSES,
  type CardKind,
  type FeatCard,
  type FeatCardInput,
  type FeatCategory,
  type HerbCard,
  type HerbCardInput,
  type HerbCategory,
  type PoisonType,
  type Rarity,
  type SpellCard,
  type SpellCardInput,
  type SpellcastingClass,
  type SpellSchool,
} from "../../../lib/cards";
import { WavyRule } from "../_compendium/decorations";
import type { Dictionary } from "../dictionaries";
import { saveCard, type CardSaveResult } from "./actions";
import { Cell } from "./card-parts";

type CardsDict = Dictionary["cards"];
export type SavedCard = Extract<CardSaveResult, { ok: true }>;

/** Qué abrir: una tarjeta nueva (con el nombre ya escrito, si vino del buscador) o una para editar. */
export type CardRequest =
  | { kind: "spell"; name?: string; card?: SpellCard }
  | { kind: "feat"; name?: string; card?: FeatCard }
  | { kind: "herb"; name?: string; card?: HerbCard };

interface CardDialogProps {
  /** `null` cierra el modal. */
  request: CardRequest | null;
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
 */
export function CardDialog({ request, locale, dict, signedIn, onSaved, onClose }: CardDialogProps) {
  // Lo último que se abrió sigue a la vista mientras el modal se cierra (la animación de salida).
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={dict.close} className="max-w-2xl gap-0 p-0">
        {shown &&
          (signedIn ? (
            // Una tarjeta nueva por pedido: el formulario arranca de cero.
            <CardForm key={requestKey(shown)} request={shown} locale={locale} dict={dict} onSaved={onSaved} onCancel={onClose} />
          ) : (
            <SignInPrompt locale={locale} dict={dict} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

const requestKey = (r: CardRequest) => `${r.kind}:${r.card?.id ?? "new"}:${r.name ?? ""}`;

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

/* --------------------------------------------------------------- borradores */

type SpellDraft = Omit<SpellCardInput, "material_text" | "higher_levels"> & { material_text: string; higher_levels: string };
type FeatDraft = Omit<FeatCardInput, "prerequisite"> & { prerequisite: string };
/** El precio se escribe como texto: vacío es «sin precio». */
type HerbDraft = Omit<HerbCardInput, "cost_gp" | "rarity" | "poison_type"> & { cost_gp: string; rarity: Rarity | ""; poison_type: PoisonType | "" };

const isSchool = (s: string): s is SpellSchool => (SPELL_SCHOOLS as readonly string[]).includes(s);
const isCategory = (c: string): c is FeatCategory => (FEAT_CATEGORIES as readonly string[]).includes(c);
const isCaster = (c: string): c is SpellcastingClass => (SPELLCASTING_CLASSES as readonly string[]).includes(c);
const isHerbCategory = (c: string): c is HerbCategory => (HERB_CATEGORIES as readonly string[]).includes(c);
const isPoisonType = (t: string): t is PoisonType => (POISON_TYPES as readonly string[]).includes(t);
const isRarity = (r: string): r is Rarity => (RARITIES as readonly string[]).includes(r);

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

/** Vacío es "no tiene" (la API guarda `null`). */
const orNull = (text: string) => text.trim() || null;

const spellInput = (d: SpellDraft): SpellCardInput => ({
  ...d,
  material_text: d.material ? orNull(d.material_text) : null,
  higher_levels: orNull(d.higher_levels),
});
const featInput = (d: FeatDraft): FeatCardInput => ({ ...d, prerequisite: orNull(d.prerequisite) });
const herbInput = (d: HerbDraft): HerbCardInput => ({
  ...d,
  cost_gp: d.cost_gp.trim() ? Number(d.cost_gp) : null,
  rarity: d.rarity || null,
  // El tipo solo va en un veneno: la API rechaza otro (`HerbCardIn`).
  poison_type: d.category === "poison" ? d.poison_type || null : null,
});

/* ---------------------------------------------------------------- formulario */

interface CardFormProps {
  request: CardRequest;
  locale: Locale;
  dict: CardsDict;
  onSaved: (saved: SavedCard) => void;
  onCancel: () => void;
}

function CardForm({ request, locale, dict, onSaved, onCancel }: CardFormProps) {
  const id = useId();
  const editing = request.card !== undefined;
  const [spell, setSpell] = useState(() => spellDraft(request.name, request.kind === "spell" ? request.card : undefined));
  const [feat, setFeat] = useState(() => featDraft(request.name, request.kind === "feat" ? request.card : undefined));
  const [herb, setHerb] = useState(() => herbDraft(request.name, request.kind === "herb" ? request.card : undefined));

  // Lo común (nombre y publicar) del borrador del tipo que se está editando.
  const common = { spell, feat, herb }[request.kind];
  const setCommon = (change: Partial<Pick<SpellDraft, "name" | "published">>) => {
    if (request.kind === "spell") setSpell({ ...spell, ...change });
    else if (request.kind === "feat") setFeat({ ...feat, ...change });
    else setHerb({ ...herb, ...change });
  };

  // Lo escrito viaja en el pedido: el formulario se guarda tal como estaba al apretar «Guardar».
  const [error, submit, pending] = useActionState(
    async (_previous: string | null, { kind, input }: { kind: CardKind; input: SpellCardInput | FeatCardInput | HerbCardInput }) => {
      // Una coma partiría la entrada en dos en el equipo de la hoja: se avisa antes de que la API la rechace.
      if (kind === "herb" && GEAR_SEPARATORS.test(input.name)) return dict.nameSeparators;
      const result = await saveCard(kind, input, locale, request.card?.id);
      if (!result.ok) return result.error;
      onSaved(result);
      return null;
    },
    null,
  );

  const TITLES: Record<CardKind, [string, string]> = {
    spell: [dict.newSpell, dict.editSpell],
    feat: [dict.newFeat, dict.editFeat],
    herb: [dict.newHerb, dict.editHerb],
  };
  const title = TITLES[request.kind][editing ? 1 : 0];

  function payload(): { kind: CardKind; input: SpellCardInput | FeatCardInput | HerbCardInput } {
    if (request.kind === "spell") return { kind: "spell", input: spellInput(spell) };
    if (request.kind === "feat") return { kind: "feat", input: featInput(feat) };
    return { kind: "herb", input: herbInput(herb) };
  }

  return (
    <form action={() => submit(payload())} className="flex flex-col gap-5 px-[clamp(20px,4vw,36px)] pt-7 pb-6">
      <DialogTitle className="eyebrow m-0 pr-10 text-[13px] text-oxblood">{title}</DialogTitle>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>{dict.name}</Label>
        <input
          id={`${id}-name`}
          required
          maxLength={CARD_LIMITS.name}
          value={common.name}
          onChange={(e) => setCommon({ name: e.target.value })}
          autoComplete="off"
          // El nombre es el título de la tarjeta: Bodoni grande sobre una línea, como en el libro.
          className="display w-full border-0 border-b border-sepia bg-transparent px-0 py-1 text-[clamp(28px,5vw,40px)] leading-[1.1] text-ink uppercase outline-none placeholder:text-ink-soft/50 focus-visible:border-oxblood"
        />
      </div>

      {request.kind === "spell" && <SpellFields id={id} draft={spell} setDraft={setSpell} dict={dict} locale={locale} />}
      {request.kind === "feat" && <FeatFields id={id} draft={feat} setDraft={setFeat} dict={dict} />}
      {request.kind === "herb" && <HerbFields id={id} draft={herb} setDraft={setHerb} dict={dict} />}

      <div className="flex flex-col gap-1 border-t border-ink/15 pt-4">
        <Diamond label={dict.publish} checked={common.published} onChange={(published) => setCommon({ published })} />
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

/* ------------------------------------------------------------------ piezas */

const cellInput =
  "w-full min-w-0 border-0 bg-transparent p-0 font-serif text-[17px] text-ink outline-none placeholder:text-ink-soft/60 focus-visible:underline focus-visible:decoration-oxblood";

/** Casilla con rombo: concentración, ritual, componentes. Sigue siendo un checkbox para el teclado y los lectores. */
function Diamond({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[16px] text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="m-0 size-3 shrink-0 rotate-45 cursor-pointer appearance-none border border-ink bg-paper checked:border-oxblood checked:bg-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
      />
      {label}
    </label>
  );
}

function SpellFields({
  id,
  draft,
  setDraft,
  dict,
  locale,
}: {
  id: string;
  draft: SpellDraft;
  setDraft: (d: SpellDraft) => void;
  dict: CardsDict;
  locale: Locale;
}) {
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

function FeatFields({
  id,
  draft,
  setDraft,
  dict,
}: {
  id: string;
  draft: FeatDraft;
  setDraft: (d: FeatDraft) => void;
  dict: CardsDict;
}) {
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

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

function HerbFields({
  id,
  draft,
  setDraft,
  dict,
}: {
  id: string;
  draft: HerbDraft;
  setDraft: (d: HerbDraft) => void;
  dict: CardsDict;
}) {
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
