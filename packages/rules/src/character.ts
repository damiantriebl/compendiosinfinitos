import { DEFAULT_LOCALE, type Locale, type Localized } from "@repo/i18n";
import { Creature, type CreatureBase, type CreaturePayload } from "./creature";
import { formatDistance } from "./format";
import { SENSES } from "./monster";
import { asInt, asList, asObject, asText, findId, readAlignment, readDice, withSign } from "./normalize";
import {
  idByName, readFeatRefs, readSpellRefs, readTraits, traitFromLine, traitsAsText, idsOf,
  type Catalog, type FeatInfo, type FeatRef, type SpellInfo, type SpellRef, type TraitPayload,
} from "./refs";
import {
  ABILITIES, ABILITY_INFO, ALIGNMENTS, ARMOR, CLASSES, DAMAGE_TYPES, GENERIC_SPECIES, SIZES, SKILLS, SKILL_LIST,
  SPECIES, WEAPONS, WEAPON_CATEGORIES, WEAPON_PROPERTIES, sameInAllLocales,
  type Ability, type Alignment, type ArmorId, type ArmorType, type ClassData, type ClassId, type DamageType,
  type SpeciesData, type WeaponCategory, type WeaponData, type WeaponId, type WeaponProperty,
} from "./tables";

export type SheetValuesRecord = Record<string, string | boolean>;

/** Opciones de `toSheetValues`: el catálogo resuelve los ids; `locale` es el idioma del texto (por defecto `es`). */
export interface SheetValuesOptions { catalog?: Catalog; locale?: Locale }

/** Marca de truco en la columna de nivel de conjuros: T (truco), C (cantrip), T (truque). */
export const CANTRIP_MARK: Localized = { es: "T", en: "C", pt: "T" };

export const COINS = ["cp", "sp", "ep", "gp", "pp"] as const;
export type Coin = (typeof COINS)[number];

/** Arma fuera de tabla (improvisada, homebrew). */
export interface CustomWeaponPayload { name: string; dice: string; dmg: DamageType; props?: WeaponProperty[] }

/** Una clase dentro de una multiclase. */
export interface ClassEntry { id: string; lvl: number; sub?: string }

export interface CharacterPayload extends CreaturePayload {
  name: string;
  /** Especie: id de la tabla; si no está, se conserva el texto. */
  species: string;
  bg?: string;
  /**
   * Clase 2024 o "civilian" (con `lvl` y `sub` en la raíz), o multiclase: `[{ id, lvl, sub? }, …]`.
   * En multiclase el orden importa (la primera es la clase inicial) y se ignoran `lvl` y `sub` de la raíz.
   */
  cls: string | ClassEntry[];
  sub?: string;
  lvl?: number;
  /** Armas por id de tabla, o propias. */
  weapons?: (string | CustomWeaponPayload)[];
  armor?: string;
  shield?: boolean;
  tools?: string[];
  langs?: string[];
  gear?: string[];
  /** Rasgos propios (de clase, de oficio…). Los de especie los pone la tabla. */
  traits?: TraitPayload[];
  /** Dotes: id de la base, o `{ name, desc? }` si es homebrew. */
  feats?: FeatRef[];
  /** Conjuros y trucos: id de la base, o los datos mínimos si es homebrew. */
  spells?: SpellRef[];
  look?: string;
  story?: string;
  align?: Alignment;
  coins?: Partial<Record<Coin, number>>;
}

/** Clase con su nivel, ya normalizada. */
export interface ClassLevel { id: ClassId; level: number; subclass?: string }

/**
 * `id` solo en las de tabla; las propias sin datos son solo un nombre (sin ataque calculado).
 * `name` está en los tres idiomas; en las propias es el mismo texto en todos.
 */
export interface ResolvedWeapon { id?: WeaponId; name: Localized; data?: WeaponData; custom: boolean }

interface CharacterData extends CreatureBase {
  name: string;
  species: string;
  background?: string;
  classes: ClassLevel[];
  weapons: ResolvedWeapon[];
  armor?: ArmorId;
  shield: boolean;
  tools: string[];
  languages: string[];
  equipment: string[];
  traits: TraitPayload[];
  feats: FeatRef[];
  spells: SpellRef[];
  appearance?: string;
  backstory?: string;
  alignment?: Alignment;
  coins: Record<Coin, number>;
}

const WEAPON_ROWS = 6;
const SPELL_ROWS = 30;
const MAX_LEVEL = 20;
/** En la hoja, subclase vacía de una clase dentro de una multiclase. */
const NO_SUBCLASS = "—";

export class Character extends Creature {
  readonly name: string;
  /** Id de `SPECIES`, o el texto tal cual si la especie no está en la tabla. */
  readonly species: string;
  readonly background?: string;
  /** Al menos una. La primera es la clase inicial. */
  readonly classes: readonly ClassLevel[];
  readonly weapons: readonly ResolvedWeapon[];
  readonly armor?: ArmorId;
  readonly shield: boolean;
  readonly tools: readonly string[];
  readonly languages: readonly string[];
  readonly equipment: readonly string[];
  readonly traits: readonly TraitPayload[];
  /** Id de la base o dote en línea. */
  readonly feats: readonly FeatRef[];
  /** Id de la base o conjuro en línea. */
  readonly spells: readonly SpellRef[];
  readonly appearance?: string;
  readonly backstory?: string;
  readonly alignment?: Alignment;
  readonly coins: Readonly<Record<Coin, number>>;

  private constructor(d: CharacterData, warnings: string[]) {
    super(d, warnings);
    this.name = d.name;
    this.species = d.species;
    this.background = d.background;
    this.classes = d.classes.map((c) => Object.freeze({ ...c }));
    this.weapons = d.weapons;
    this.armor = d.armor;
    this.shield = d.shield;
    this.tools = d.tools;
    this.languages = d.languages;
    this.equipment = d.equipment;
    this.traits = d.traits;
    this.feats = d.feats;
    this.spells = d.spells;
    this.appearance = d.appearance;
    this.backstory = d.backstory;
    this.alignment = d.alignment;
    this.coins = d.coins;
  }

  // ── Entrada ─────────────────────────────────────────────

  /**
   * Normaliza el JSON del modelo/API. Tolera ids, nombres en cualquiera de los tres idiomas, tildes y
   * mayúsculas; corrige y avisa (los avisos, en español).
   */
  static fromPayload(raw: unknown): Character {
    const o = asObject(raw);
    const warnings: string[] = [];
    const base = Creature.readBase(o, warnings);

    const name = asText(o.name, 80) ?? "Sin nombre";
    if (!asText(o.name)) warnings.push("name: falta el nombre.");

    const speciesId = findId(SPECIES, o.species);
    const species = speciesId ?? asText(o.species, 40) ?? "human";
    if (!speciesId) warnings.push(`species: «${species}» no está en la tabla; se usan tamaño M y 9 m.`);

    const classes = Character.readClasses(o, warnings);

    const armor = findId(ARMOR, o.armor);
    if (o.armor != null && !armor) warnings.push(`armor: «${String(o.armor)}» no está en la tabla; se ignora.`);

    const weapons = (Array.isArray(o.weapons) ? o.weapons : asList(o.weapons)).flatMap((x): ResolvedWeapon[] => {
      if (typeof x === "string") {
        const id = findId(WEAPONS, x);
        if (id) return [{ id, name: WEAPONS[id].name, data: WEAPONS[id], custom: false }];
        warnings.push(`weapons: «${x}» fuera de tabla; va sin ataque calculado.`);
        return [{ name: sameInAllLocales(x.trim()), custom: true }];
      }
      if (x && typeof x === "object") {
        const p = x as Partial<Record<keyof CustomWeaponPayload, unknown>>;
        const weaponName = asText(p.name, 40);
        const damageType = findId(DAMAGE_TYPES, p.dmg);
        if (weaponName && readDice(p.dice) && damageType) {
          const properties = asList(p.props).flatMap((prop) => findId(WEAPON_PROPERTIES, prop) ?? []);
          const localizedName = sameInAllLocales(weaponName);
          return [{ name: localizedName, custom: true, data: { name: localizedName, category: "simple", die: p.dice as string, damageType, properties } }];
        }
        warnings.push("weapons: arma propia incompleta (name, dice, dmg); se descarta.");
      }
      return [];
    });

    const rawCoins = o.coins && typeof o.coins === "object" ? (o.coins as Record<string, unknown>) : {};
    const coins = Object.fromEntries(
      COINS.map((c) => [c, asInt(rawCoins[c], 0, 1_000_000, 0, `coins.${c}`, warnings)]),
    ) as Record<Coin, number>;

    return new Character(
      {
        ...base,
        name,
        species,
        background: asText(o.bg, 40),
        classes,
        weapons,
        armor,
        shield: o.shield === true,
        tools: asList(o.tools),
        languages: asList(o.langs),
        equipment: asList(o.gear),
        traits: readTraits(o.traits, "traits", warnings),
        feats: readFeatRefs(o.feats, warnings),
        spells: readSpellRefs(o.spells, warnings),
        appearance: asText(o.look),
        backstory: asText(o.story),
        alignment: readAlignment(o.align),
        coins,
      },
      warnings,
    );
  }

  /**
   * `cls` simple (string + `lvl`/`sub` de la raíz) o multiclase (array de `{ id, lvl, sub? }` o de strings).
   * Descarta clases desconocidas, suma niveles de ids repetidos y acota el total a 1–20, siempre con aviso.
   */
  private static readClasses(o: Record<string, unknown>, warnings: string[]): ClassLevel[] {
    const rootSub = asText(o.sub, 40);
    const single = (id: ClassId): ClassLevel[] =>
      [{ id, level: asInt(o.lvl, 1, MAX_LEVEL, 1, "lvl", warnings), subclass: rootSub }];

    if (!Array.isArray(o.cls)) {
      const id = findId(CLASSES, o.cls);
      if (!id && o.cls != null) warnings.push(`cls: «${String(o.cls)}» no está en la tabla; se usa Civil.`);
      return single(id ?? "civilian");
    }

    const out: ClassLevel[] = [];
    o.cls.forEach((item: unknown, i) => {
      let rawId: unknown = item;
      let level = 1;
      let subclass: string | undefined;
      if (typeof item === "string") {
        warnings.push(`cls[${i}]: «${item}» sin nivel; queda en 1.`);
      } else if (item && typeof item === "object") {
        const e = item as Partial<Record<keyof ClassEntry, unknown>>;
        rawId = e.id;
        level = asInt(e.lvl, 1, MAX_LEVEL, 1, `cls[${i}].lvl`, warnings);
        subclass = asText(e.sub, 40);
      }
      const id = findId(CLASSES, rawId);
      if (!id) {
        warnings.push(`cls[${i}]: «${String(rawId)}» no está en la tabla; se descarta.`);
        return;
      }
      const previous = out.find((c) => c.id === id);
      if (previous) {
        warnings.push(`cls[${i}]: ${id} repetida; se suman los niveles.`);
        previous.level += level;
        previous.subclass ??= subclass;
        return;
      }
      out.push({ id, level, subclass });
    });

    if (!out.length) {
      warnings.push("cls: ninguna clase válida; se usa Civil.");
      return single("civilian");
    }

    const total = out.reduce((s, c) => s + c.level, 0);
    if (o.lvl != null && Number(o.lvl) !== total) {
      warnings.push(`lvl: ${String(o.lvl)} no coincide con la suma de niveles de cls (${total}); se ignora.`);
    }
    if (rootSub && !out.some((c) => c.subclass === rootSub)) {
      warnings.push(`sub: «${rootSub}» se ignora con cls en forma de lista; va dentro de cada clase.`);
    }
    // Se recorta desde la última clase agregada, sin bajar ninguna de nivel 1.
    let excess = total - MAX_LEVEL;
    if (excess > 0) {
      warnings.push(`cls: nivel total ${total} fuera de rango; queda en ${MAX_LEVEL}.`);
      for (let i = out.length - 1; i >= 0 && excess > 0; i--) {
        const c = out[i]!;
        const cut = Math.min(excess, c.level - 1);
        c.level -= cut;
        excess -= cut;
      }
    }
    return out;
  }

  /**
   * Reconstruye el personaje desde la hoja (p. ej. después de que el usuario la editó) para mandarlo compacto.
   * La maestría no tiene casilla: se deduce si el valor escrito es mod + 2×competencia.
   * La clase se lee como "Guerrero 3 / Mago 2"; sin números, es una sola clase con el nivel del campo `level`.
   * `locale` es el idioma en que está escrita la hoja: clases, especie, armas y alineamiento se buscan primero
   * en ese idioma (y después en los otros dos) y viajan como ids.
   * `catalog` es el mismo que se usó en `toSheetValues`: un conjuro o una dote cuyo nombre esté ahí vuelve a ser
   * su id (y sus otras columnas salen de la base); lo demás viaja en línea, como homebrew.
   */
  static fromSheetValues(v: SheetValuesRecord, locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): Character {
    const s = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : undefined);
    const abilities = Object.fromEntries(ABILITIES.map((a) => [a, Number(s(`${a.toLowerCase()}.score`) ?? 10)]));
    const level = Number(s("level") ?? 1) || 1;
    const pb = 2 + Math.floor((level - 1) / 4);
    const prof: string[] = [];
    const expertise: string[] = [];
    for (const skill of SKILL_LIST) {
      const { ability, key } = SKILLS[skill];
      const k = `${ability.toLowerCase()}.${key}`;
      if (v[`${k}_prof`] !== true) continue;
      prof.push(skill);
      if (Number(s(k)) === Creature.modifier(abilities[ability] ?? 10) + 2 * pb) expertise.push(skill);
    }
    // Las salvaciones tildadas viajan todas: las de la clase se descartan solas al comparar en `toJSON`.
    const saves = ABILITIES.filter((a) => v[`${a.toLowerCase()}.save_prof`] === true);
    const lines = (k: string) => (s(k) ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    const spellId = idByName(catalog.spells);
    const spells: SpellRef[] = [];
    for (let i = 1; i <= SPELL_ROWS; i++) {
      const row = `cantrips_and_spells.${i}`;
      const spellName = s(`${row}.name`);
      if (!spellName) continue;
      const id = spellId(spellName);
      if (id !== undefined) {
        spells.push(id);
        continue;
      }
      spells.push({
        name: spellName, lvl: Number(s(`${row}.level`) ?? 0) || 0,
        time: s(`${row}.casting_time`), range: s(`${row}.range`), notes: s(`${row}.notes`),
        conc: v[`${row}.concentration`] === true, ritual: v[`${row}.ritual`] === true, mat: v[`${row}.material`] === true,
      });
    }

    const splitSlash = (text: string | undefined) => (text ?? "").split("/").map((p) => p.trim()).filter(Boolean);
    const parsed = splitSlash(s("class")).map((part) => {
      const m = /^(.*?)\s+(\d+)$/.exec(part);
      return m ? { name: m[1]!, lvl: Number(m[2]) } : { name: part, lvl: undefined };
    });
    const subclasses = splitSlash(s("subclass")).map((p) => (p === NO_SUBCLASS ? undefined : p));
    // Lo que no está en la tabla viaja tal cual: `fromPayload` lo descarta o lo conserva, con aviso.
    const classId = (name: string) => findId(CLASSES, name, locale) ?? name;
    const classFields = parsed.length > 1
      ? { cls: parsed.map((p, i) => ({ id: classId(p.name), lvl: p.lvl ?? 1, ...(subclasses[i] ? { sub: subclasses[i] } : {}) })) }
      : { cls: parsed[0] && classId(parsed[0].name), lvl: parsed[0]?.lvl ?? level, sub: s("subclass") };

    const weapons = Array.from({ length: WEAPON_ROWS }, (_, i) => s(`weapons_and_cantrips.${i + 1}.name`))
      .filter((n): n is string => Boolean(n))
      .map((n) => findId(WEAPONS, n, locale) ?? n);
    const species = s("species");
    const split = (k: string) => asList(s(k));
    const featId = idByName(catalog.feats);
    return Character.fromPayload({
      name: s("name"), species: (species && findId(SPECIES, species, locale)) ?? species, bg: s("background"), ...classFields,
      abilities, prof, expertise, saves, weapons, tools: split("tools"), langs: split("languages"),
      gear: split("equipment"), traits: lines("class_features_col1").map(traitFromLine),
      feats: lines("feats").map(traitFromLine).map((f): FeatRef => featId(f.name) ?? f), spells,
      look: s("appearance"), story: s("backstory_personality"),
      align: readAlignment(s("alignment"), locale),
      coins: Object.fromEntries(COINS.map((c) => [c, Number(s(c) ?? 0)])),
    } satisfies Partial<Record<keyof CharacterPayload, unknown>>);
    // Nota: armadura y escudo no se reconstruyen (la hoja no los guarda por nombre). Conjuros y dotes vuelven
    // como id solo si están en `catalog`; sin él, vuelven como datos en línea.
  }

  // ── Reglas (todo lo calculado) ─────────────────────────────

  /** Id de la clase inicial. */
  get classId(): ClassId {
    return this.classes[0]!.id;
  }

  /** Datos de la clase inicial. */
  get classData(): ClassData {
    return CLASSES[this.classId] ?? CLASSES.civilian;
  }

  /** Nivel total (suma de todas las clases). */
  get level(): number {
    return this.classes.reduce((s, c) => s + c.level, 0);
  }

  get isMulticlass(): boolean {
    return this.classes.length > 1;
  }

  get speciesData(): SpeciesData {
    return SPECIES[this.species as keyof typeof SPECIES] ?? { ...GENERIC_SPECIES, name: sameInAllLocales(this.species) };
  }

  get proficiencyBonus(): number {
    return 2 + Math.floor((this.level - 1) / 4);
  }

  /** Las de la clase inicial (en multiclase no se suman) más las que vengan en `saves` (dotes). */
  get saveProficiencies(): ReadonlySet<Ability> {
    return new Set<Ability>([...this.classData.saves, ...this.extraSaves]);
  }

  /**
   * Primer nivel de la clase inicial: dado máximo + CON. Cada nivel siguiente, de cualquier clase:
   * promedio fijo de su dado (dado/2 + 1) + CON. Mínimo 1 por nivel.
   */
  get hpMax(): number {
    if (this.overrides.hp !== undefined) return this.overrides.hp;
    const con = this.mod("CON");
    return this.classes.reduce((total, c, i) => {
      const { hitDie } = CLASSES[c.id];
      const first = i === 0 ? Math.max(1, hitDie + con) : 0;
      const rest = (i === 0 ? c.level - 1 : c.level) * Math.max(1, hitDie / 2 + 1 + con);
      return total + first + rest;
    }, 0);
  }

  /** Agrupados por dado, el mayor primero: "3d10 + 2d6". */
  get hitDice(): string {
    const byDie = new Map<number, number>();
    for (const c of this.classes) {
      const die = CLASSES[c.id].hitDie;
      byDie.set(die, (byDie.get(die) ?? 0) + c.level);
    }
    return [...byDie].sort(([a], [b]) => b - a).map(([die, n]) => `${n}d${die}`).join(" + ");
  }

  /** Entrenamiento con armas y armaduras: la clase inicial completa + lo que aporta cada clase agregada. */
  get training(): { armor: ReadonlySet<ArmorType>; shields: boolean; weapons: ReadonlySet<WeaponCategory> } {
    const [first, ...rest] = this.classes.map((c) => CLASSES[c.id] as ClassData);
    const armor = new Set<ArmorType>(first!.armor);
    const weapons = new Set<WeaponCategory>(first!.weapons);
    let shields = first!.shields;
    for (const c of rest) {
      c.multiclass?.armor?.forEach((a) => armor.add(a));
      c.multiclass?.weapons?.forEach((w) => weapons.add(w));
      shields ||= c.multiclass?.shields === true;
    }
    return { armor, shields, weapons };
  }

  get ac(): number {
    if (this.overrides.ac !== undefined) return this.overrides.ac;
    const dex = this.mod("DEX");
    const shield = this.shield ? 2 : 0;
    if (!this.armor) {
      // No se acumula: vale la de la primera clase (en orden) que la tenga.
      const extra = this.classes.map((c) => (CLASSES[c.id] as ClassData).unarmoredDefense).find(Boolean);
      // El Monje pierde la defensa sin armadura si usa escudo.
      if (extra && !(extra === "WIS" && this.shield)) return 10 + dex + this.mod(extra) + shield;
      return 10 + dex + shield;
    }
    const { type, ac } = ARMOR[this.armor];
    const base = type === "light" ? ac + dex : type === "medium" ? ac + Math.min(dex, 2) : ac;
    return base + shield;
  }

  /** `martialIf` (Monje, Pícaro) solo cuenta como clase inicial. */
  isProficientWith(weapon: WeaponData): boolean {
    if (this.training.weapons.has(weapon.category)) return true;
    return weapon.category === "martial" && (this.classData.martialIf ?? []).some((p) => weapon.properties.includes(p));
  }

  /**
   * Bonificador de ataque y daño ("1d4+2 contundente", con el tipo de daño en `locale`).
   * A distancia usa DEX; sutil, la mejor entre STR y DEX; el resto, STR.
   */
  attack(weapon: ResolvedWeapon, locale: Locale = DEFAULT_LOCALE): { bonus: number; damage: string } | undefined {
    if (!weapon.data) return undefined;
    const { properties, die, damageType } = weapon.data;
    const str = this.mod("STR");
    const dex = this.mod("DEX");
    const mod = properties.includes("ranged") ? dex : properties.includes("finesse") ? Math.max(str, dex) : str;
    const prof = weapon.custom || this.isProficientWith(weapon.data) ? this.proficiencyBonus : 0;
    return { bonus: mod + prof, damage: `${die}${mod ? withSign(mod) : ""} ${DAMAGE_TYPES[damageType].name[locale]}` };
  }

  /** La de la primera clase lanzadora, en orden (la hoja tiene un solo campo). */
  get spellcastingAbility(): Ability | undefined {
    return this.classes.map((c) => (CLASSES[c.id] as ClassData).spellcasting).find(Boolean);
  }

  get spellSaveDc(): number | undefined {
    const a = this.spellcastingAbility;
    return a ? 8 + this.proficiencyBonus + this.mod(a) : undefined;
  }

  get spellAttackBonus(): number | undefined {
    const a = this.spellcastingAbility;
    return a ? this.proficiencyBonus + this.mod(a) : undefined;
  }

  /** Velocidad en metros: la de la especie, salvo que se fije en `over.speed`. */
  get speed(): number {
    return this.overrides.speed ?? this.speedOfSpecies;
  }

  private get speedOfSpecies(): number {
    return this.speciesData.speed;
  }

  /** Ids que hay que pedirle a la base antes de `toSheetValues({ catalog })`. */
  get spellIds(): number[] {
    return idsOf(this.spells);
  }

  get featIds(): number[] {
    return idsOf(this.feats);
  }

  /** "Guerrero" con una sola clase; "Guerrero 3 / Mago 2" en multiclase ("Fighter 3 / Wizard 2" en inglés). */
  classLabel(locale: Locale = DEFAULT_LOCALE): string {
    if (!this.isMulticlass) return this.classData.name[locale];
    return this.classes.map((c) => `${CLASSES[c.id].name[locale]} ${c.level}`).join(" / ");
  }

  /** Subclases unidas con " / ". En multiclase, las clases sin subclase llevan "—" para conservar el orden. */
  get subclassLabel(): string | undefined {
    if (!this.classes.some((c) => c.subclass)) return undefined;
    if (!this.isMulticlass) return this.classes[0]!.subclass;
    return this.classes.map((c) => c.subclass ?? NO_SUBCLASS).join(" / ");
  }

  // ── Salida ─────────────────────────────────────────────

  /** JSON compacto, sin nada calculado. Es lo que viaja por la API y lo que usa `JSON.stringify`. */
  toJSON(): CharacterPayload {
    const payload: CharacterPayload = this.isMulticlass
      ? {
        name: this.name, species: this.species,
        cls: this.classes.map((c) => ({ id: c.id, lvl: c.level, ...(c.subclass ? { sub: c.subclass } : {}) })),
        ...this.basePayload(),
      }
      : { name: this.name, species: this.species, cls: this.classId, lvl: this.level, ...this.basePayload() };
    if (!this.isMulticlass && this.classes[0]!.subclass) payload.sub = this.classes[0]!.subclass;
    if (this.background) payload.bg = this.background;
    if (this.weapons.length) {
      payload.weapons = this.weapons.map((w) => {
        if (w.id) return w.id;
        // Las propias tienen el mismo nombre en los tres idiomas.
        if (!w.data) return w.name[DEFAULT_LOCALE];
        const { die, damageType, properties } = w.data;
        return { name: w.name[DEFAULT_LOCALE], dice: die, dmg: damageType, ...(properties.length ? { props: [...properties] } : {}) };
      });
    }
    if (this.armor) payload.armor = this.armor;
    if (this.shield) payload.shield = true;
    if (this.tools.length) payload.tools = [...this.tools];
    if (this.languages.length) payload.langs = [...this.languages];
    if (this.equipment.length) payload.gear = [...this.equipment];
    if (this.traits.length) payload.traits = this.traits.map((t) => ({ ...t }));
    if (this.feats.length) payload.feats = this.feats.map((f) => (typeof f === "number" ? f : { ...f }));
    if (this.spells.length) payload.spells = this.spells.map((sp) => (typeof sp === "number" ? sp : { ...sp }));
    // Las salvaciones de la clase no viajan: se deducen.
    const classSaves = new Set<Ability>(this.classData.saves);
    const extra = ABILITIES.filter((a) => this.extraSaves.has(a) && !classSaves.has(a));
    if (extra.length) payload.saves = extra;
    else delete payload.saves;
    if (this.appearance) payload.look = this.appearance;
    if (this.backstory) payload.story = this.backstory;
    if (this.alignment) payload.align = this.alignment;
    const coins = Object.fromEntries(COINS.filter((c) => this.coins[c] > 0).map((c) => [c, this.coins[c]]));
    if (Object.keys(coins).length) payload.coins = coins;
    return payload;
  }

  /**
   * Expande todo a las claves de la hoja de personaje (`@repo/character-sheet`). Las casillas en false se omiten.
   * `catalog` resuelve los ids de conjuros y dotes; un id que no esté se muestra tal cual.
   * `locale` (por defecto `es`) elige el idioma de los nombres de tabla, las unidades (pies en inglés,
   * metros en español y portugués) y los textos que se generan.
   */
  toSheetValues({ catalog = {}, locale = DEFAULT_LOCALE }: SheetValuesOptions = {}): SheetValuesRecord {
    const v: SheetValuesRecord = {};
    const put = (k: string, value: string | number | boolean | undefined) => {
      if (value === undefined || value === false || value === "") return;
      v[k] = typeof value === "number" ? String(value) : value;
    };
    const species = this.speciesData;
    const training = this.training;

    put("name", this.name);
    put("background", this.background);
    put("class", this.classLabel(locale));
    put("subclass", this.subclassLabel);
    put("species", species.name[locale]);
    put("level", this.level);
    put("ac", this.ac);
    put("hp_max", this.hpMax);
    put("hp_current", this.hpMax);
    put("hit_dice_max", this.hitDice);
    put("proficiency_bonus", withSign(this.proficiencyBonus));
    put("initiative", withSign(this.initiative));
    put("speed", formatDistance(this.speed, locale));
    put("size", SIZES[species.size].abbr[locale]);
    put("passive_perception", this.passivePerception);

    for (const a of ABILITIES) {
      const p = a.toLowerCase();
      put(`${p}.score`, this.abilities[a]);
      put(`${p}.mod`, withSign(this.mod(a)));
      put(`${p}.save`, withSign(this.save(a)));
      put(`${p}.save_prof`, this.saveProficiencies.has(a));
    }
    for (const skill of SKILL_LIST) {
      const { ability, key } = SKILLS[skill];
      const k = `${ability.toLowerCase()}.${key}`;
      put(k, withSign(this.skillValue(skill)));
      put(`${k}_prof`, this.proficiencies.has(skill));
    }

    this.weapons.slice(0, WEAPON_ROWS).forEach((weapon, i) => {
      const row = `weapons_and_cantrips.${i + 1}`;
      const atk = this.attack(weapon, locale);
      put(`${row}.name`, weapon.name[locale]);
      put(`${row}.attack_bonus_dc`, atk && withSign(atk.bonus));
      put(`${row}.damage_type`, atk?.damage);
      put(`${row}.notes`, weapon.data?.properties.map((p) => WEAPON_PROPERTIES[p].name[locale]).join(", "));
    });

    put("class_features_col1", traitsAsText(this.traits));
    const feats = this.feats.map((f): FeatInfo => (typeof f === "number" ? (catalog.feats?.[f] ?? { name: String(f) }) : f));
    put("feats", traitsAsText(feats));
    this.spells.slice(0, SPELL_ROWS).forEach((ref, i) => {
      const row = `cantrips_and_spells.${i + 1}`;
      const spell: Partial<SpellInfo> & { name: string } = typeof ref === "number" ? (catalog.spells?.[ref] ?? { name: String(ref) }) : ref;
      put(`${row}.name`, spell.name);
      put(`${row}.level`, spell.lvl === undefined ? undefined : spell.lvl === 0 ? CANTRIP_MARK[locale] : spell.lvl);
      put(`${row}.casting_time`, spell.time);
      put(`${row}.range`, spell.range);
      put(`${row}.concentration`, spell.conc === true);
      put(`${row}.ritual`, spell.ritual === true);
      put(`${row}.material`, spell.mat === true);
      put(`${row}.notes`, spell.notes);
    });
    const darkvision = species.darkvision
      ? `${SENSES.darkvision[locale]} (${formatDistance(species.darkvision, locale)}).\n`
      : "";
    put("species_traits", `${darkvision}${species.traits[locale]}`.trim());
    put("armor_light", training.armor.has("light"));
    put("armor_medium", training.armor.has("medium"));
    put("armor_heavy", training.armor.has("heavy"));
    put("shields", training.shields);
    put("weapons", (["simple", "martial"] as const).filter((c) => training.weapons.has(c))
      .map((c) => WEAPON_CATEGORIES[c].name[locale]).join(", "));
    put("tools", this.tools.join(", "));

    const sa = this.spellcastingAbility;
    if (sa) {
      put("spellcasting_ability", ABILITY_INFO[sa].abbr[locale]);
      put("spellcasting_mod", withSign(this.mod(sa)));
      put("spell_save_dc", this.spellSaveDc);
      put("spell_attack_bonus", withSign(this.spellAttackBonus!));
    }

    put("appearance", this.appearance);
    put("backstory_personality", this.backstory);
    put("alignment", this.alignment && ALIGNMENTS[this.alignment].name[locale]);
    put("languages", this.languages.join(", "));
    put("equipment", this.equipment.join(", "));
    for (const c of COINS) put(c, this.coins[c] || undefined);
    return v;
  }

  /**
   * "Dagna Picoroca · enano, civil 1" o "… · enano, guerrero 3 / mago 2": para mostrar después de generar.
   * En inglés: "Dagna Picoroca · dwarf, fighter 3 / wizard 2".
   */
  summary(locale: Locale = DEFAULT_LOCALE): string {
    const label = this.classLabel(locale);
    const cls = this.isMulticlass ? label : `${label} ${this.level}`;
    return `${this.name} · ${this.speciesData.name[locale].toLocaleLowerCase(locale)}, ${cls.toLocaleLowerCase(locale)}`;
  }
}
