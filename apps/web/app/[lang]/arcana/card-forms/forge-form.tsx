import { HTML_LANG, type Locale } from "@repo/i18n";
import { DAMAGE_TYPES, WEAPON_PROPERTIES } from "@repo/rules";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Textarea } from "@repo/ui/components/textarea";
import {
  AMMO_TYPES,
  COIN_CP,
  COINS,
  DAMAGE_PATTERN,
  DAMAGE_TYPE_IDS,
  distanceIn,
  distanceToFt,
  FORGE_CATEGORIES,
  FORGE_LIMITS,
  FORGE_RARITIES,
  FORGE_SECTIONS,
  isArmorStats,
  isForgeCategory,
  isWeaponStats,
  splitCost,
  USES_METRIC,
  WEAPON_MASTERIES,
  WEAPON_PROPERTY_IDS,
  weightIn,
  weightToLb,
  type AmmoType,
  type Coin,
  type DamageTypeId,
  type ForgeCard,
  type ForgeCardInput,
  type ForgeCategory,
  type ForgeRarity,
  type ForgeSection,
  type ForgeStats,
  type WeaponMastery,
  type WeaponPropertyId,
} from "../../../../lib/forge";
import { WavyRule } from "../../_compendium/decorations";
import { Cell, machineLabel } from "../card-parts";
import { cellInput, Diamond, oneOf, orNull, type CardFieldsProps, type CardFormSpec, type CardPreset } from "./shared";

/**
 * Un objeto de la Forja (`docs/specs/forge.md`). Los campos cambian con la categoría: daño, tipo, dominio y propiedades
 * en un arma; CA, Fuerza y sigilo en una armadura; rareza, sintonización y objeto base en un objeto mágico. Precio,
 * peso y descripción, en todos.
 *
 * El peso y los alcances se escriben en las unidades del idioma (kg y m en español y portugués, lb y ft en inglés) y
 * viajan en libras y pies; el precio, en la moneda que se elija, y viaja en piezas de cobre. Lo que no corresponde a la
 * categoría no se manda: la API lo rechazaría (`ForgeCardIn`).
 */

/**
 * Un número que se escribe en las unidades del idioma. Sin tocar vale `base` (en libras o pies, como lo guarda la API),
 * así abrir y guardar una tarjeta no cambia nada por redondeo. Lo escrito guarda en qué unidades se escribió.
 */
interface UnitText {
  base: number | null;
  text?: string;
  metric?: boolean;
}

/** Las propiedades que llevan alcance. */
type RangedProperty = "ammunition" | "thrown";

export interface ForgeDraft {
  name: string;
  published: boolean;
  category: ForgeCategory;
  section: ForgeSection;
  description: string;
  /** Cuánto, en `coin`. Vacío es «sin precio». */
  cost: string;
  coin: Coin;
  weight: UnitText;
  // Arma.
  damage: string;
  damageType: DamageTypeId;
  mastery: WeaponMastery | "";
  properties: WeaponPropertyId[];
  ranges: Record<RangedProperty, { normal: UnitText; long: UnitText }>;
  ammo: AmmoType;
  versatileDice: string;
  unlessMounted: boolean;
  // Armadura.
  ac: string;
  strength: string;
  stealthDisadvantage: boolean;
  // Mágico.
  rarity: ForgeRarity | "";
  attunement: boolean;
  attunementBy: string;
  baseItem: string;
}

const isDamageType = oneOf(DAMAGE_TYPE_IDS);
const isMastery = oneOf(WEAPON_MASTERIES);
const isAmmo = oneOf(AMMO_TYPES);
const isRarity = oneOf(FORGE_RARITIES);
const isCoin = oneOf(COINS);
const isProperty = oneOf(WEAPON_PROPERTY_IDS);
const isSectionOf = (category: ForgeCategory, value: unknown): value is ForgeSection =>
  typeof value === "string" && (FORGE_SECTIONS[category] as readonly string[]).includes(value);
const firstSection = (category: ForgeCategory): ForgeSection => FORGE_SECTIONS[category][0];

/** La categoría y la sección de una tarjeta nueva: las de `preset` si son válidas (la pestaña, o lo que buscaba la hoja). */
function presetPlace(preset: CardPreset | undefined): { category: ForgeCategory; section: ForgeSection } {
  const category = isForgeCategory(preset?.category) ? preset.category : "weapon";
  const sections = Array.isArray(preset?.sections) ? preset.sections : [preset?.section];
  const section = sections.find((s): s is ForgeSection => isSectionOf(category, s)) ?? firstSection(category);
  return { category, section };
}

const unit = (base: number | null | undefined): UnitText => ({ base: base ?? null });
const noRange = () => ({ normal: unit(null), long: unit(null) });

function forgeDraft(name = "", card?: ForgeCard, preset?: CardPreset): ForgeDraft {
  const place =
    card && isForgeCategory(card.category) && isSectionOf(card.category, card.section)
      ? { category: card.category, section: card.section }
      : presetPlace(preset);
  const stats: ForgeStats = card?.stats ?? {};
  const weapon = isWeaponStats(stats) ? stats : undefined;
  const armor = isArmorStats(stats) ? stats : undefined;
  const properties = weapon?.properties ?? [];
  const property = (id: WeaponPropertyId) => properties.find((p) => p.id === id);
  const rangeOf = (id: RangedProperty) => {
    const range = property(id)?.range;
    return range ? { normal: unit(range[0]), long: unit(range[1]) } : noRange();
  };
  const ammo = property("ammunition")?.ammo;
  const price = card?.cost_cp == null ? null : splitCost(card.cost_cp);
  return {
    name: card?.name ?? name,
    published: card?.published ?? false,
    ...place,
    description: card?.description ?? "",
    cost: price ? String(price.amount) : "",
    coin: price?.coin ?? "gp",
    weight: unit(card?.weight_lb),
    damage: weapon?.damage ?? "",
    damageType: weapon && isDamageType(weapon.damage_type) ? weapon.damage_type : "slashing",
    mastery: weapon?.mastery && isMastery(weapon.mastery) ? weapon.mastery : "",
    properties: properties.map((p) => p.id).filter(isProperty),
    ranges: { ammunition: rangeOf("ammunition"), thrown: rangeOf("thrown") },
    ammo: ammo && isAmmo(ammo) ? ammo : "arrow",
    versatileDice: property("versatile")?.dice ?? "",
    unlessMounted: property("two_handed")?.unless_mounted === true,
    ac: armor ? String(armor.ac) : "",
    strength: armor?.strength ? String(armor.strength) : "",
    stealthDisadvantage: armor?.stealth_disadvantage === true,
    rarity: card?.rarity && isRarity(card.rarity) ? card.rarity : "",
    attunement: card?.attunement ?? false,
    attunementBy: card?.attunement_by ?? "",
    baseItem: card?.base_item ?? "",
  };
}

/** Un número escrito con coma o con punto decimal: `null` si está vacío, `NaN` si no es un número. */
function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  return clean ? Number(clean) : null;
}

/** Lo que vale un `UnitText` en libras o pies: lo escrito pasado a esas unidades, o el valor de la tarjeta. */
function unitBase(value: UnitText, toBase: (n: number, metric: boolean) => number): number | null {
  if (value.text === undefined) return value.base;
  const n = parseDecimal(value.text);
  return n === null ? null : toBase(n, value.metric ?? false);
}

/** Libras con tres decimales como mucho: 0,125 kg son ¼ lb, no 0,25000000000000006. */
const roundLb = (lb: number) => Math.round(lb * 1000) / 1000;

/** El alcance de una propiedad, en pies, como lo pide la API: `[normal, largo]`. */
function rangeFt(draft: ForgeDraft, id: RangedProperty): [number, number] | null {
  const normal = unitBase(draft.ranges[id].normal, distanceToFt);
  const long = unitBase(draft.ranges[id].long, distanceToFt);
  return normal === null || long === null ? null : [normal, long];
}

/** Una propiedad con sus datos: alcance y munición, daño a dos manos o «salvo a caballo». */
function propertyStats(draft: ForgeDraft, id: WeaponPropertyId) {
  switch (id) {
    case "ammunition":
      return { id, range: rangeFt(draft, id), ammo: draft.ammo };
    case "thrown":
      return { id, range: rangeFt(draft, id) };
    case "versatile":
      return { id, dice: draft.versatileDice.trim() };
    case "two_handed":
      return draft.unlessMounted ? { id, unless_mounted: true } : { id };
    default:
      return { id };
  }
}

/** `stats` según la categoría (`STATS_BY_CATEGORY` de la API). */
function statsOf(draft: ForgeDraft): ForgeStats {
  if (draft.category === "weapon") {
    return {
      damage: draft.damage.trim(),
      damage_type: draft.damageType,
      ...(draft.mastery ? { mastery: draft.mastery } : {}),
      // En el orden de la SRD, sin repetidas.
      properties: WEAPON_PROPERTY_IDS.filter((p) => draft.properties.includes(p)).map((p) => propertyStats(draft, p)),
    } as ForgeStats;
  }
  if (draft.category === "armor") {
    const shield = draft.section === "shield";
    return {
      ac: Number(draft.ac),
      // El escudo no pide Fuerza ni delata en Sigilo.
      ...(!shield && draft.strength.trim() ? { strength: Number(draft.strength) } : {}),
      stealth_disadvantage: !shield && draft.stealthDisadvantage,
    };
  }
  return {};
}

function forgeInput(d: ForgeDraft): ForgeCardInput {
  const magic = d.category === "magic";
  const weight = unitBase(d.weight, weightToLb);
  return {
    name: d.name,
    category: d.category,
    section: d.section,
    description: orNull(d.description),
    // Rareza, sintonización y objeto base solo en un objeto mágico; «por quién», solo con sintonización.
    base_item: magic ? orNull(d.baseItem) : null,
    rarity: magic ? d.rarity || null : null,
    attunement: magic && d.attunement,
    attunement_by: magic && d.attunement ? orNull(d.attunementBy) : null,
    cost_cp: d.cost.trim() ? Number(d.cost) * COIN_CP[d.coin] : null,
    weight_lb: weight === null ? null : roundLb(weight),
    stats: statsOf(d),
    published: d.published,
  };
}

/** Lo que el navegador no controla: un alcance normal mayor que el largo. */
function validateForge(d: ForgeDraft, dict: CardFieldsProps<ForgeDraft>["dict"]): string | null {
  if (d.category !== "weapon") return null;
  for (const id of ["ammunition", "thrown"] as const) {
    const range = d.properties.includes(id) ? rangeFt(d, id) : null;
    if (range && range[0] > range[1]) return dict.forge.rangeInvalid;
  }
  return null;
}

/* ------------------------------------------------------------------ campos */

/** Un decimal con coma o punto, hasta tres decimales: el peso y los alcances. */
const DECIMAL = "[0-9]+([.,][0-9]{1,3})?";
/** `DAMAGE_PATTERN` sin las anclas: `pattern` ya pide que coincida todo. */
const DAMAGE = DAMAGE_PATTERN.source.replace(/^\^|\$$/g, "");

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** Cómo se muestra un `UnitText` en el campo: lo escrito, o el valor de la tarjeta en las unidades del idioma. */
function unitShown(value: UnitText, locale: Locale, fromBase: (n: number, metric: boolean) => number): string {
  if (value.text !== undefined) return value.text;
  if (value.base === null) return "";
  return new Intl.NumberFormat(HTML_LANG[locale], { useGrouping: false, maximumFractionDigits: 3 }).format(
    fromBase(value.base, USES_METRIC[locale]),
  );
}

function ForgeFields({ id, draft, setDraft, dict, locale }: CardFieldsProps<ForgeDraft>) {
  const t = dict.forge;
  const set = <K extends keyof ForgeDraft>(key: K, value: ForgeDraft[K]) => setDraft({ ...draft, [key]: value });
  const typed = (text: string): UnitText => ({ base: null, text, metric: USES_METRIC[locale] });
  const sections = FORGE_SECTIONS[draft.category] as readonly ForgeSection[];
  const sectionNames = t.sections[draft.category] as Record<string, string>;
  const shield = draft.section === "shield";

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-category`}>{dict.category}</Label>
          <NativeSelect
            id={`${id}-category`}
            value={draft.category}
            // Otra categoría arranca en su primera sección.
            onChange={(e) =>
              isForgeCategory(e.target.value) && setDraft({ ...draft, category: e.target.value, section: firstSection(e.target.value) })
            }
          >
            {FORGE_CATEGORIES.map((c) => (
              <NativeSelectOption key={c} value={c}>
                {t.categories[c]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {sections.length > 1 && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-section`}>{t.section}</Label>
            <NativeSelect
              id={`${id}-section`}
              value={draft.section}
              onChange={(e) => isSectionOf(draft.category, e.target.value) && set("section", e.target.value)}
            >
              {sections.map((s) => (
                <NativeSelectOption key={s} value={s}>
                  {sectionNames[s] ?? s}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>

      <WavyRule />

      {draft.category === "weapon" && (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Cell label={t.damage} htmlFor={`${id}-damage`}>
              <input
                id={`${id}-damage`}
                required
                pattern={DAMAGE}
                maxLength={6}
                value={draft.damage}
                onChange={(e) => set("damage", e.target.value)}
                placeholder="1d8"
                autoComplete="off"
                className={cellInput}
              />
            </Cell>
            <Cell label={t.damageType} htmlFor={`${id}-damage-type`}>
              <select
                id={`${id}-damage-type`}
                value={draft.damageType}
                onChange={(e) => isDamageType(e.target.value) && set("damageType", e.target.value)}
                className={`${cellInput} cursor-pointer`}
              >
                {DAMAGE_TYPE_IDS.map((d) => (
                  <option key={d} value={d}>
                    {capitalize(DAMAGE_TYPES[d].name[locale])}
                  </option>
                ))}
              </select>
            </Cell>
            <Cell label={t.mastery} htmlFor={`${id}-mastery`}>
              <select
                id={`${id}-mastery`}
                value={draft.mastery}
                onChange={(e) => set("mastery", isMastery(e.target.value) ? e.target.value : "")}
                className={`${cellInput} cursor-pointer`}
              >
                <option value="">{t.noMastery}</option>
                {WEAPON_MASTERIES.map((m) => (
                  <option key={m} value={m}>
                    {capitalize(t.masteries[m])}
                  </option>
                ))}
              </select>
            </Cell>
          </div>

          <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
            <legend className={`${machineLabel} mb-3 p-0`}>{t.properties}</legend>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
              {WEAPON_PROPERTY_IDS.map((p) => (
                <Diamond
                  key={p}
                  label={capitalize(WEAPON_PROPERTIES[p].name[locale])}
                  checked={draft.properties.includes(p)}
                  onChange={(on) => set("properties", on ? [...draft.properties, p] : draft.properties.filter((x) => x !== p))}
                />
              ))}
            </div>
            {(["ammunition", "thrown"] as const)
              .filter((p) => draft.properties.includes(p))
              .map((p) => (
                <div key={p} className={`grid grid-cols-1 gap-2 ${p === "ammunition" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  {(["normal", "long"] as const).map((end) => (
                    <Cell
                      key={end}
                      label={`${capitalize(WEAPON_PROPERTIES[p].name[locale])}: ${end === "normal" ? t.rangeNormal : t.rangeLong}`}
                      htmlFor={`${id}-${p}-${end}`}
                    >
                      <input
                        id={`${id}-${p}-${end}`}
                        required
                        inputMode="decimal"
                        pattern={DECIMAL}
                        value={unitShown(draft.ranges[p][end], locale, distanceIn)}
                        onChange={(e) => set("ranges", { ...draft.ranges, [p]: { ...draft.ranges[p], [end]: typed(e.target.value) } })}
                        autoComplete="off"
                        className={cellInput}
                      />
                    </Cell>
                  ))}
                  {p === "ammunition" && (
                    <Cell label={t.ammo} htmlFor={`${id}-ammo`}>
                      <select
                        id={`${id}-ammo`}
                        value={draft.ammo}
                        onChange={(e) => isAmmo(e.target.value) && set("ammo", e.target.value)}
                        className={`${cellInput} cursor-pointer`}
                      >
                        {AMMO_TYPES.map((a) => (
                          <option key={a} value={a}>
                            {capitalize(t.ammoTypes[a])}
                          </option>
                        ))}
                      </select>
                    </Cell>
                  )}
                </div>
              ))}
            {draft.properties.includes("versatile") && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Cell label={t.versatileDice} htmlFor={`${id}-versatile`}>
                  <input
                    id={`${id}-versatile`}
                    required
                    pattern={DAMAGE}
                    maxLength={6}
                    value={draft.versatileDice}
                    onChange={(e) => set("versatileDice", e.target.value)}
                    placeholder="1d10"
                    autoComplete="off"
                    className={cellInput}
                  />
                </Cell>
              </div>
            )}
            {draft.properties.includes("two_handed") && (
              <Diamond label={capitalize(t.unlessMounted)} checked={draft.unlessMounted} onChange={(v) => set("unlessMounted", v)} />
            )}
          </fieldset>
        </>
      )}

      {draft.category === "armor" && (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Cell label={shield ? t.acShield : t.ac} htmlFor={`${id}-ac`}>
              <input
                id={`${id}-ac`}
                type="number"
                inputMode="numeric"
                required
                min={0}
                max={30}
                step={1}
                value={draft.ac}
                onChange={(e) => set("ac", e.target.value)}
                placeholder={shield ? "2" : "14"}
                autoComplete="off"
                className={cellInput}
              />
            </Cell>
            {!shield && (
              <Cell label={t.strength} htmlFor={`${id}-strength`}>
                <input
                  id={`${id}-strength`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  step={1}
                  value={draft.strength}
                  onChange={(e) => set("strength", e.target.value)}
                  placeholder="13"
                  autoComplete="off"
                  className={cellInput}
                />
              </Cell>
            )}
          </div>
          {!shield && (
            <Diamond label={t.stealthDisadvantage} checked={draft.stealthDisadvantage} onChange={(v) => set("stealthDisadvantage", v)} />
          )}
        </>
      )}

      {draft.category === "magic" && (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Cell label={t.rarity} htmlFor={`${id}-rarity`}>
              <select
                id={`${id}-rarity`}
                value={draft.rarity}
                onChange={(e) => set("rarity", isRarity(e.target.value) ? e.target.value : "")}
                className={`${cellInput} cursor-pointer`}
              >
                <option value="">{t.noRarity}</option>
                {FORGE_RARITIES.map((r) => (
                  <option key={r} value={r}>
                    {t.rarities[r]}
                  </option>
                ))}
              </select>
            </Cell>
            <Cell label={t.baseItem} htmlFor={`${id}-base-item`}>
              <input
                id={`${id}-base-item`}
                maxLength={FORGE_LIMITS.baseItem}
                value={draft.baseItem}
                onChange={(e) => set("baseItem", e.target.value)}
                placeholder={t.baseItemPlaceholder}
                autoComplete="off"
                className={cellInput}
              />
            </Cell>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Diamond label={t.attunement} checked={draft.attunement} onChange={(v) => set("attunement", v)} />
            {/* «Por quién» solo va si requiere sintonización (la API rechaza otro). */}
            {draft.attunement && (
              <div className="min-w-[min(260px,100%)] flex-1">
                <Cell label={t.attunementBy} htmlFor={`${id}-attunement-by`}>
                  <input
                    id={`${id}-attunement-by`}
                    maxLength={FORGE_LIMITS.attunementBy}
                    value={draft.attunementBy}
                    onChange={(e) => set("attunementBy", e.target.value)}
                    placeholder={t.attunementByPlaceholder}
                    autoComplete="off"
                    className={cellInput}
                  />
                </Cell>
              </div>
            )}
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Cell label={t.cost} htmlFor={`${id}-cost`}>
          <input
            id={`${id}-cost`}
            type="number"
            inputMode="numeric"
            min={0}
            max={Math.floor(FORGE_LIMITS.costCp / COIN_CP[draft.coin])}
            step={1}
            value={draft.cost}
            onChange={(e) => set("cost", e.target.value)}
            placeholder="15"
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
        <Cell label={t.coin} htmlFor={`${id}-coin`}>
          <select
            id={`${id}-coin`}
            value={draft.coin}
            onChange={(e) => isCoin(e.target.value) && set("coin", e.target.value)}
            className={`${cellInput} cursor-pointer`}
          >
            {COINS.map((c) => (
              <option key={c} value={c}>
                {t.coins[c]}
              </option>
            ))}
          </select>
        </Cell>
        <Cell label={t.weightLabel} htmlFor={`${id}-weight`}>
          <input
            id={`${id}-weight`}
            inputMode="decimal"
            pattern={DECIMAL}
            value={unitShown(draft.weight, locale, weightIn)}
            onChange={(e) => set("weight", typed(e.target.value))}
            placeholder={USES_METRIC[locale] ? "1,5" : "3"}
            autoComplete="off"
            className={cellInput}
          />
        </Cell>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-description`}>{dict.description}</Label>
        <Textarea
          id={`${id}-description`}
          rows={7}
          maxLength={FORGE_LIMITS.description}
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          className="min-h-40 text-[17px] leading-relaxed"
        />
      </div>
    </>
  );
}

export const forgeForm: CardFormSpec<"forge", ForgeDraft> = {
  title: (dict, editing) => (editing ? dict.forge.edit : dict.forge.new),
  // El nombre va al equipo de la hoja (y a la tabla de armas): sin comas.
  goesToGear: true,
  draft: forgeDraft,
  toInput: forgeInput,
  validate: validateForge,
  Fields: ForgeFields,
};
