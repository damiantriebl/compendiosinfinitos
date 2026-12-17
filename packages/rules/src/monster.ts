import { DEFAULT_LOCALE, type Locale, type Localized } from "@repo/i18n";
import { Creature, type CreatureBase, type CreaturePayload } from "./creature";
import { distanceUnit, distanceValue, formatDistance, formatNumber, renderDistances, type DistanceUnit } from "./format";
import {
  asInt, asList, asObject, asText, average, findId, readAbility, readAlignment, readDice, readSize, withSign,
} from "./normalize";
import { readTraits, type TraitPayload } from "./refs";
import {
  ABILITIES, ABILITY_INFO, ALIGNMENTS, CHALLENGE_RATINGS, CONDITIONS, CREATURE_TYPES, DAMAGE_TYPES, inGender, SIZES,
  type Ability, type Alignment, type CreatureTypeId, type DamageType, type GrammaticalGender, type Size,
} from "./tables";

const t = (es: string, en: string, pt: string): Localized => ({ es, en, pt });

/**
 * Tipo de movimiento → texto que se antepone en el bloque, por idioma (caminar va sin texto). El orden es el del
 * bloque: caminar primero y el resto en orden alfabético inglés, como en la SRD.
 */
export const SPEEDS = {
  walk: t("", "", ""),
  burrow: t("excavar", "Burrow", "escavação"),
  climb: t("trepar", "Climb", "escalada"),
  fly: t("volar", "Fly", "voo"),
  swim: t("nadar", "Swim", "natação"),
} as const satisfies Record<string, Localized>;
/**
 * Sentidos especiales, por idioma, en el orden del bloque (alfabético inglés, como en la SRD). `darkvision` también lo
 * usa la hoja de los personajes.
 */
export const SENSES = {
  blindsight: t("Visión ciega", "Blindsight", "Percepção às Cegas"),
  darkvision: t("Visión en la oscuridad", "Darkvision", "Visão no Escuro"),
  tremorsense: t("Sentido sísmico", "Tremorsense", "Sentido Sísmico"),
  truesight: t("Visión verdadera", "Truesight", "Visão Verdadeira"),
} as const satisfies Record<string, Localized>;
type SpeedKey = keyof typeof SPEEDS;
export type SenseKey = keyof typeof SENSES;

/** Acción que pide una tirada de salvación (alientos, miradas, venenos). */
export interface SavePayload {
  /** Atributo con el que salva el objetivo. */
  ability: Ability;
  /** CD fijada a mano. Si falta, se calcula: 8 + competencia + modificador de `from`. */
  dc?: number;
  /** Atributo del monstruo del que sale la CD. Por defecto, su atributo más alto. */
  from?: Ability;
  /** Con éxito, mitad de daño. */
  half?: boolean;
}

/**
 * Acción. Con `dice` es un ataque (bonificador y daño se calculan); con `save` pide una salvación
 * (la CD se calcula). Sin ninguno, es solo texto (Multiataque…).
 */
export interface ActionPayload {
  name: string;
  /**
   * "melee" cuerpo a cuerpo (por defecto), "ranged" a distancia o "both", las dos cosas (armas arrojadizas: "Melee or
   * Ranged Attack Roll: +4, reach 5 ft. or range 20/60 ft.").
   */
  kind?: "melee" | "ranged" | "both";
  /** Atributo del ataque. Por defecto DEX a distancia y STR en los otros dos. */
  ability?: Ability;
  /** Bonificador de ataque fijado a mano. Si falta, se calcula: modificador + competencia. */
  hit?: number;
  save?: SavePayload;
  dice?: string;
  dmg?: DamageType;
  /** Daño extra, sin modificador: "plus 3 (1d6) Acid damage". */
  plus?: ExtraDamage[];
  /**
   * Cuerpo a cuerpo: el alcance en metros (se traduce: "reach 15 ft.", "alcance 4,5 m"). Como texto se muestra tal cual
   * (las salvaciones lo usan para el área: "each creature in a 60-foot Cone").
   */
  reach?: string | number;
  /**
   * A distancia: alcance normal y largo, en metros. Por defecto 24/96 (80/320 ft). Un número solo es un alcance sin
   * largo: "range 120 ft.".
   */
  range?: number | [number, number];
  /** Lo que sigue al daño. Si empieza con coma, sigue la misma oración: ", and the target has the Prone condition.". */
  desc?: string;
}

/** Daño extra de un ataque. */
export interface ExtraDamage {
  dice: string;
  dmg: DamageType;
}

export interface MonsterPayload extends CreaturePayload {
  name: string;
  /** Tamaño. De acá sale el dado de golpe. */
  size: Size;
  /** Segundo tamaño posible: "Medium or Small". */
  size_alt?: Size;
  /** Enjambre: tamaño de cada criatura que lo forma ("Medium Swarm of Tiny Beasts"); `size` es el del enjambre. */
  swarm?: Size;
  /** Tipo de criatura: id de `CREATURE_TYPES` (`dragon`, `undead`…), o texto si es homebrew. */
  type: CreatureTypeId | (string & {});
  /** Etiqueta entre paréntesis que sigue al tipo: "(Elfo)", "(cambiaformas)". Texto libre. */
  tag?: string;
  align?: Alignment;
  /** Valor de desafío: "1/4", "5". De acá salen competencia y PX. */
  cr: string;
  /** PX fijados a mano, solo si no son los del VD: un VD 0 que no ataca da 0 PX en vez de 10. */
  xp?: number;
  /** La CA de un monstruo no se deduce (armadura natural): viaja. `ac_note` es la nota ("armadura natural"). */
  ac: number;
  ac_note?: string;
  /** Cantidad de dados de golpe. El dado sale del tamaño y el bono de CON. */
  hd: number;
  /** Metros, de a medio metro (5 ft = 1,5 m). */
  speed?: Partial<Record<SpeedKey, number>>;
  /** Con velocidad de vuelo, puede quedarse suspendido en el aire: "Fly 90 ft. (hover)". */
  hover?: boolean;
  /**
   * Línea de velocidad como texto, cuando los números no alcanzan: formas alternativas ("30 ft., 40 ft. (bear form
   * only)") o "Climb or Fly 20 ft.". Reemplaza la línea calculada; `speed` sigue teniendo los números.
   */
  speed_text?: string;
  /** Metros, de a medio metro. */
  senses?: Partial<Record<SenseKey, number>>;
  /** Nota de un sentido, entre paréntesis después de la distancia: "unimpeded by magical Darkness". */
  sense_notes?: Partial<Record<SenseKey, string>>;
  langs?: string[];
  /** Resistencias, inmunidades y vulnerabilidades: ids de `DAMAGE_TYPES` (se traducen) o texto libre. */
  res?: string[];
  imm?: string[];
  vuln?: string[];
  /** Inmunidad a condiciones: ids de `CONDITIONS` (se traducen) o texto libre. */
  cond_imm?: string[];
  /** Equipo que lleva: "Leather Armor", "Shortbow". Texto libre. */
  gear?: string[];
  /** Tiene guarida: el bloque suma los PX en la guarida, que son los del VD siguiente. */
  lair?: boolean;
  traits?: TraitPayload[];
  actions?: ActionPayload[];
  /** Acciones adicionales. */
  bonus?: TraitPayload[];
  reactions?: TraitPayload[];
  legendary?: TraitPayload[];
  desc?: string;
}

export interface ResolvedAction { name: string; text: string }

/** Bloque de estadísticas listo para mostrar. Todo string, todo calculado. */
export interface MonsterStatBlock {
  name: string;
  line: string;
  ac: string;
  hp: string;
  initiative: string;
  speed: string;
  abilities: Record<Ability, { score: number; mod: string; save: string }>;
  skills: string;
  senses: string;
  languages: string;
  resistances?: string;
  immunities?: string;
  vulnerabilities?: string;
  gear?: string;
  cr: string;
  traits: ResolvedAction[];
  actions: ResolvedAction[];
  bonus: ResolvedAction[];
  reactions: ResolvedAction[];
  legendary: ResolvedAction[];
  description?: string;
}

interface MonsterData extends CreatureBase {
  name: string;
  size: Size;
  sizeAlt?: Size;
  swarm?: Size;
  type: string;
  tag?: string;
  alignment: Alignment;
  cr: string;
  xpOverride?: number;
  ac: number;
  acNote?: string;
  hitDiceCount: number;
  speeds: Partial<Record<SpeedKey, number>>;
  hover: boolean;
  speedText?: string;
  senses: Partial<Record<SenseKey, number>>;
  senseNotes: Partial<Record<SenseKey, string>>;
  languages: string[];
  resistances: string[];
  immunities: string[];
  vulnerabilities: string[];
  conditionImmunities: string[];
  gear: string[];
  lair: boolean;
  traits: TraitPayload[];
  actions: ActionPayload[];
  bonus: TraitPayload[];
  reactions: TraitPayload[];
  legendary: TraitPayload[];
  description?: string;
}

/** Textos fijos del bloque de estadísticas. */
const TEXT = {
  melee: t("Ataque cuerpo a cuerpo", "Melee Attack Roll", "Ataque corpo a corpo"),
  ranged: t("Ataque a distancia", "Ranged Attack Roll", "Ataque à distância"),
  both: t("Ataque cuerpo a cuerpo o a distancia", "Melee or Ranged Attack Roll", "Ataque corpo a corpo ou à distância"),
  plus: t("más", "plus", "mais"),
  reach: t("alcance", "reach", "alcance"),
  range: t("alcance", "range", "alcance"),
  hit: t("Impacto", "Hit", "Acerto"),
  dc: t("CD", "DC", "CD"),
  failure: t("Fallo", "Failure", "Falha"),
  halfOnSuccess: t("Éxito: mitad de daño.", "Success: Half damage.", "Sucesso: metade do dano."),
  passivePerception: t("Percepción pasiva", "Passive Perception", "Percepção Passiva"),
  xp: t("PX", "XP", "XP"),
  proficiencyBonus: t("BC", "PB", "BP"),
  or: t("o", "or", "ou"),
  swarm: t("Enjambre", "Swarm", "Enxame"),
  hover: t("levitar", "hover", "pairar"),
  inLair: t("en su guarida", "in lair", "no covil"),
  none: t("Ninguno", "None", "Nenhum"),
} as const satisfies Record<string, Localized>;

/** Tipos en plural, para los enjambres: "Swarm of Tiny Beasts". */
const TYPE_PLURALS: Record<CreatureTypeId, Localized> = {
  aberration: t("aberraciones", "Aberrations", "aberrações"),
  beast: t("bestias", "Beasts", "feras"),
  celestial: t("celestiales", "Celestials", "celestiais"),
  construct: t("constructos", "Constructs", "constructos"),
  dragon: t("dragones", "Dragons", "dragões"),
  elemental: t("elementales", "Elementals", "elementais"),
  fey: t("feéricos", "Fey", "fadas"),
  fiend: t("infernales", "Fiends", "corruptores"),
  giant: t("gigantes", "Giants", "gigantes"),
  humanoid: t("humanoides", "Humanoids", "humanoides"),
  monstrosity: t("monstruosidades", "Monstrosities", "monstruosidades"),
  ooze: t("cienos", "Oozes", "limos"),
  plant: t("plantas", "Plants", "plantas"),
  undead: t("muertos vivientes", "Undead", "mortos-vivos"),
};

/**
 * El tamaño en el idioma pedido; en español y portugués, en minúscula y concordando en género y número («diminutas»).
 * Un id que no está en `SIZES` (tampoco «constructor», que el objeto hereda) se muestra tal cual.
 */
const sizeIn = (size: string, g: GrammaticalGender, locale: Locale, plural = false) => {
  if (!Object.hasOwn(SIZES, size)) return size;
  const entry = SIZES[size as Size];
  const name = inGender(entry, g, locale);
  // En los dos idiomas el plural de todas las formas de tamaño es la forma más «s» («grandes», «miúdas»).
  return locale === "en" ? name : `${name.toLocaleLowerCase(locale)}${plural ? "s" : ""}`;
};

/** Lo que `creatureKind` necesita de una criatura: el payload o una fila del listado del Bestiario. */
export interface CreatureKindInput {
  /** Id de `CREATURE_TYPES`, o el texto de un tipo fuera de tabla. */
  type: string;
  /** Id de `SIZES`; uno desconocido se muestra tal cual. */
  size: string;
  /** Segundo tamaño posible: «Medium or Small». */
  sizeAlt?: string;
  /** Subtipo, ya traducido. */
  tag?: string;
  /** Tamaño de cada criatura, si es un enjambre. */
  swarm?: string;
}

/**
 * Tipo, tamaño y subtipo de una criatura en el orden de cada idioma, y el género con el que concuerda su alineamiento
 * (en inglés, siempre `m`). En inglés, como en la SRD: «Medium or Small Humanoid (Wizard)», «Large Swarm of Tiny
 * Beasts». En español y portugués el sustantivo va primero, con mayúscula, y el resto en minúscula y concordando con
 * él: «Humanoide mediano o pequeño (mago)», «Enjambre grande de bestias diminutas». Un enjambre es masculino y sus
 * criaturas concuerdan con su propio tipo; un tipo fuera de tabla va en masculino.
 */
export function creatureKind({ type, size, sizeAlt, tag, swarm }: CreatureKindInput, locale: Locale): { text: string; gender: GrammaticalGender } {
  // `Object.hasOwn`: un tipo inventado como «constructor» no tiene que leer el prototipo de la tabla.
  const known = Object.hasOwn(CREATURE_TYPES, type) ? CREATURE_TYPES[type as CreatureTypeId] : undefined;
  const typeName = known?.name[locale] ?? type;
  const plural = known ? TYPE_PLURALS[type as CreatureTypeId][locale] : type;
  if (locale === "en") {
    const sizes = `${sizeIn(size, "m", locale)}${sizeAlt ? ` ${TEXT.or.en} ${sizeIn(sizeAlt, "m", locale)}` : ""}`;
    const noun = swarm ? `${TEXT.swarm.en} of ${sizeIn(swarm, "m", locale)} ${plural}` : typeName;
    return { text: `${sizes} ${noun}${tag ? ` (${tag})` : ""}`, gender: "m" };
  }
  const typeGender: GrammaticalGender = known?.gender[locale] ?? "m";
  const gender: GrammaticalGender = swarm ? "m" : typeGender;
  const head = swarm ? TEXT.swarm[locale] : typeName;
  const sizes = `${sizeIn(size, gender, locale)}${sizeAlt ? ` ${TEXT.or[locale]} ${sizeIn(sizeAlt, gender, locale)}` : ""}`;
  const members = swarm ? ` de ${plural} ${sizeIn(swarm, typeGender, locale, true)}` : "";
  const subtype = tag ? ` (${tag.toLocaleLowerCase(locale)})` : "";
  return { text: `${head.charAt(0).toLocaleUpperCase(locale)}${head.slice(1)} ${sizes}${members}${subtype}`, gender };
}

/** Con signo y el menos tipográfico de la SRD ("−1", no "-1"), como la fórmula de los PG. */
const signed = (n: number) => withSign(n).replace("-", "−");

/** "Tirada de salvación de Destreza", "Dexterity Saving Throw", "Teste de Resistência de Destreza". */
const savingThrow = (ability: Ability, locale: Locale) => {
  const name = ABILITY_INFO[ability].name[locale];
  return { es: `Tirada de salvación de ${name}`, en: `${name} Saving Throw`, pt: `Teste de Resistência de ${name}` }[locale];
};

/**
 * Los tipos de daño que son sustantivos van con "de": "daño de fuego" / "dano de fogo", pero "daño contundente".
 * En portugués "elétrico" y "trovejante" son adjetivos; en español "relámpago" y "trueno", no.
 */
const DAMAGE_NOUNS: Record<"es" | "pt", ReadonlySet<DamageType>> = {
  es: new Set(["acid", "cold", "fire", "force", "lightning", "thunder", "poison"]),
  pt: new Set(["acid", "cold", "fire", "force", "poison"]),
};

/** " de daño de fuego", " Fire damage", " de dano de fogo" (con el espacio inicial). */
const damagePhrase = (type: DamageType, locale: Locale) => {
  const name = DAMAGE_TYPES[type].name[locale];
  if (locale === "en") return ` ${name} damage`;
  const de = DAMAGE_NOUNS[locale].has(type) ? "de " : "";
  return locale === "pt" ? ` de dano ${de}${name}` : ` de daño ${de}${name}`;
};

export class Monster extends Creature {
  readonly name: string;
  readonly size: Size;
  readonly sizeAlt?: Size;
  readonly swarm?: Size;
  /** Id de `CREATURE_TYPES`, o el texto tal cual si el tipo no está en la tabla. */
  readonly type: string;
  readonly tag?: string;
  readonly alignment: Alignment;
  readonly cr: string;
  readonly xpOverride?: number;
  readonly baseAc: number;
  readonly acNote?: string;
  readonly hitDiceCount: number;
  readonly speeds: Readonly<Partial<Record<SpeedKey, number>>>;
  readonly hover: boolean;
  readonly speedText?: string;
  readonly senses: Readonly<Partial<Record<SenseKey, number>>>;
  readonly senseNotes: Readonly<Partial<Record<SenseKey, string>>>;
  readonly languages: readonly string[];
  readonly resistances: readonly string[];
  readonly immunities: readonly string[];
  readonly vulnerabilities: readonly string[];
  readonly conditionImmunities: readonly string[];
  readonly gear: readonly string[];
  readonly lair: boolean;
  readonly traits: readonly TraitPayload[];
  readonly actions: readonly ActionPayload[];
  readonly bonus: readonly TraitPayload[];
  readonly reactions: readonly TraitPayload[];
  readonly legendary: readonly TraitPayload[];
  readonly description?: string;

  private constructor(d: MonsterData, warnings: string[]) {
    super(d, warnings);
    this.name = d.name;
    this.size = d.size;
    this.sizeAlt = d.sizeAlt;
    this.swarm = d.swarm;
    this.type = d.type;
    this.tag = d.tag;
    this.alignment = d.alignment;
    this.cr = d.cr;
    this.xpOverride = d.xpOverride;
    this.baseAc = d.ac;
    this.acNote = d.acNote;
    this.hitDiceCount = d.hitDiceCount;
    this.speeds = d.speeds;
    this.hover = d.hover;
    this.speedText = d.speedText;
    this.senses = d.senses;
    this.senseNotes = d.senseNotes;
    this.languages = d.languages;
    this.resistances = d.resistances;
    this.immunities = d.immunities;
    this.vulnerabilities = d.vulnerabilities;
    this.conditionImmunities = d.conditionImmunities;
    this.gear = d.gear;
    this.lair = d.lair;
    this.traits = d.traits;
    this.actions = d.actions;
    this.bonus = d.bonus;
    this.reactions = d.reactions;
    this.legendary = d.legendary;
    this.description = d.description;
  }

  // ── Entrada ─────────────────────────────────────────────

  static fromPayload(raw: unknown): Monster {
    const o = asObject(raw);
    const warnings: string[] = [];
    const base = Creature.readBase(o, warnings);

    const size = readSize(o.size) ?? "M";
    if (!readSize(o.size)) warnings.push(`size: «${String(o.size)}» desconocido; queda M.`);

    const cr = Monster.readCr(o.cr, warnings);
    /** Metros de a medio metro: 5 ft son 1,5 m y un entero los redondearía a 2. */
    const meters = (raw: unknown, field: string) => asInt(Number(raw) * 2, 0, 600, 0, field, warnings) / 2;
    const numbers = <K extends string>(raw: unknown, keys: readonly K[], field: string) => {
      const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return Object.fromEntries(
        keys.filter((k) => r[k] != null).map((k) => [k, meters(r[k], `${field}.${k}`)]),
      ) as Partial<Record<K, number>>;
    };
    const sizeOrNothing = (raw: unknown, field: string) => {
      if (raw == null) return undefined;
      const s = readSize(raw);
      if (!s) warnings.push(`${field}: «${String(raw)}» desconocido; se omite.`);
      return s;
    };
    const traits = (raw: unknown, field: string) => readTraits(raw, field, warnings);
    const readSave = (raw: unknown, actionName: string): SavePayload | undefined => {
      if (raw == null) return undefined;
      const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const ability = readAbility(r.ability ?? r.ab);
      if (!ability) {
        warnings.push(`actions.${actionName}: salvación sin atributo válido; se omite.`);
        return undefined;
      }
      const save: SavePayload = { ability };
      if (r.dc != null) save.dc = asInt(r.dc, 1, 40, 10, `actions.${actionName}.save.dc`, warnings);
      const from = readAbility(r.from);
      if (from) save.from = from;
      if (r.half === true) save.half = true;
      return save;
    };
    const actions = (Array.isArray(o.actions) ? o.actions : []).flatMap((x): ActionPayload[] => {
      const a = x as Partial<Record<keyof ActionPayload, unknown>>;
      const name = asText(a?.name, 60);
      if (!name) return (warnings.push("actions: acción sin nombre; se descarta."), []);
      if (a.dice != null && !readDice(a.dice)) warnings.push(`actions.${name}: dados «${String(a.dice)}» inválidos; queda solo el texto.`);
      const dmg = findId(DAMAGE_TYPES, a.dmg);
      if (a.dmg != null && !dmg) warnings.push(`actions.${name}: tipo de daño «${String(a.dmg)}» desconocido; se omite.`);
      const range = typeof a.range === "number"
        ? meters(a.range, `actions.${name}.range`)
        : Array.isArray(a.range) && a.range.length === 2
          ? (a.range.map((n, i) => meters(n, `actions.${name}.range.${i}`)) as [number, number])
          : undefined;
      if (a.range != null && range === undefined) warnings.push(`actions.${name}: alcance «${String(a.range)}» inválido; queda el de siempre.`);
      const plus = (Array.isArray(a.plus) ? a.plus : []).flatMap((p): ExtraDamage[] => {
        const r = p && typeof p === "object" ? (p as Record<string, unknown>) : {};
        const type = findId(DAMAGE_TYPES, r.dmg);
        if (readDice(r.dice) && type) return [{ dice: r.dice as string, dmg: type }];
        warnings.push(`actions.${name}: daño extra «${JSON.stringify(p)}» inválido; se omite.`);
        return [];
      });
      return [{
        name,
        kind: a.kind === "ranged" || a.kind === "both" ? a.kind : "melee",
        ability: readAbility(a.ability ?? (a as Record<string, unknown>).ab),
        hit: a.hit == null ? undefined : asInt(a.hit, -10, 30, 0, `actions.${name}.hit`, warnings),
        save: readSave(a.save, name),
        dice: readDice(a.dice) ? (a.dice as string) : undefined,
        dmg,
        plus: plus.length ? plus : undefined,
        reach: typeof a.reach === "number" ? meters(a.reach, `actions.${name}.reach`) : asText(a.reach, 200),
        range,
        desc: asText(a.desc),
      }];
    });

    return new Monster(
      {
        ...base,
        name: asText(o.name, 80) ?? "Criatura sin nombre",
        size,
        sizeAlt: sizeOrNothing(o.size_alt, "size_alt"),
        swarm: sizeOrNothing(o.swarm, "swarm"),
        type: Monster.readType(o.type, warnings),
        tag: asText(o.tag, 40),
        alignment: readAlignment(o.align) ?? "U",
        cr,
        xpOverride: o.xp == null ? undefined : asInt(o.xp, 0, 155_000, 0, "xp", warnings),
        ac: asInt(o.ac, 1, 30, 10, "ac", warnings),
        acNote: asText(o.ac_note, 40),
        hitDiceCount: asInt(o.hd, 1, 99, 1, "hd", warnings),
        speeds: { walk: 9, ...numbers(o.speed, Object.keys(SPEEDS) as SpeedKey[], "speed") },
        hover: o.hover === true,
        speedText: asText(o.speed_text, 200),
        senses: numbers(o.senses, Object.keys(SENSES) as SenseKey[], "senses"),
        senseNotes: Object.fromEntries(
          (Object.keys(SENSES) as SenseKey[]).flatMap((k) => {
            const notes = o.sense_notes && typeof o.sense_notes === "object" ? (o.sense_notes as Record<string, unknown>) : {};
            const note = asText(notes[k], 80);
            return note ? [[k, note]] : [];
          }),
        ),
        languages: asList(o.langs),
        resistances: asList(o.res),
        immunities: asList(o.imm),
        vulnerabilities: asList(o.vuln),
        conditionImmunities: asList(o.cond_imm),
        gear: asList(o.gear),
        lair: o.lair === true,
        traits: traits(o.traits, "traits"),
        actions,
        bonus: traits(o.bonus, "bonus"),
        reactions: traits(o.reactions, "reactions"),
        legendary: traits(o.legendary, "legendary"),
        description: asText(o.desc),
      },
      warnings,
    );
  }

  /** Id de la tabla (acepta el nombre en cualquier idioma); si no está, el texto tal cual, con aviso. */
  private static readType(raw: unknown, warnings: string[]): string {
    const id = findId(CREATURE_TYPES, raw);
    if (id) return id;
    const text = asText(raw, 40);
    if (text) {
      warnings.push(`type: «${text}» no está en la tabla; se muestra tal cual.`);
      return text;
    }
    warnings.push("type: falta el tipo de criatura; queda monstruosidad.");
    return "monstrosity";
  }

  /** Nombre del tipo en el idioma pedido (o el texto homebrew tal cual). */
  typeName(locale: Locale = DEFAULT_LOCALE): string {
    return CREATURE_TYPES[this.type as CreatureTypeId]?.name[locale] ?? this.type;
  }

  private static readCr(raw: unknown, warnings: string[]): string {
    const fractions: Record<string, string> = { "0.125": "1/8", "0.25": "1/4", "0.5": "1/2" };
    const s = typeof raw === "number" ? (fractions[String(raw)] ?? String(raw)) : typeof raw === "string" ? raw.trim() : "";
    if (s in CHALLENGE_RATINGS) return s;
    warnings.push(`cr: «${String(raw)}» inválido; queda 0.`);
    return "0";
  }

  // ── Reglas ──────────────────────────────────────────────

  get proficiencyBonus(): number {
    return CHALLENGE_RATINGS[this.cr]!.proficiencyBonus;
  }

  get xp(): number {
    return this.xpOverride ?? CHALLENGE_RATINGS[this.cr]!.xp;
  }

  get saveProficiencies(): ReadonlySet<Ability> {
    return this.extraSaves;
  }

  get hitDie(): number {
    return SIZES[this.size].hitDie;
  }

  /** PG promedio y fórmula: "45 (6d10 + 12)". El promedio se puede fijar en `over.hp`. */
  get hp(): { average: number; formula: string } {
    const n = this.hitDiceCount;
    const extra = n * this.mod("CON");
    return {
      average: this.overrides.hp ?? Math.max(1, average(n, this.hitDie, extra)),
      formula: `${n}d${this.hitDie}${extra ? ` ${extra > 0 ? "+" : "−"} ${Math.abs(extra)}` : ""}`,
    };
  }

  /** Percepción pasiva incluye competencia en PER si la tiene (heredado de Creature). */

  /** CD de una acción con salvación: la fijada, o 8 + competencia + modificador (por defecto, el más alto). */
  saveDc(save: SavePayload): number {
    if (save.dc !== undefined) return save.dc;
    const mod = save.from ? this.mod(save.from) : Math.max(...ABILITIES.map((a) => this.mod(a)));
    return 8 + this.proficiencyBonus + mod;
  }

  /**
   * Texto de una acción en `locale`. El alcance por defecto sale de los metros de la regla (1,5 m cuerpo a
   * cuerpo, 24/96 m a distancia): en inglés, "reach 5 ft." y "range 80/320 ft.". El `reach` y el `desc`
   * del payload se muestran tal cual, con sus marcadores de distancia en `unit` (por defecto, la del idioma).
   */
  resolveAction(a: ActionPayload, locale: Locale = DEFAULT_LOCALE, unit?: DistanceUnit): ResolvedAction {
    const text = this.actionText(a, locale, unit);
    return { name: renderDistances(a.name, locale, unit), text: renderDistances(text, locale, unit) };
  }

  /** El texto de `resolveAction`, todavía con los marcadores de distancia del payload. */
  private actionText(a: ActionPayload, locale: Locale, unitChoice: DistanceUnit | undefined): string {
    const dice = readDice(a.dice);
    const damageType = a.dmg ? damagePhrase(a.dmg, locale) : "";
    const tail = a.desc ? ` ${a.desc}` : "";
    // "…damage, and the target…": un `desc` que empieza con coma sigue la oración del daño.
    const sentenceEnd = a.desc?.startsWith(",") ? a.desc : `.${tail}`;
    // "plus 3 (1d6) Acid damage": el daño extra no suma modificador.
    const extra = (a.plus ?? []).map((p) => {
      const d = readDice(p.dice);
      return d ? ` ${TEXT.plus[locale]} ${average(d.count, d.sides)} (${p.dice})${damagePhrase(p.dmg, locale)}` : "";
    }).join("");

    if (a.save) {
      // En las salvaciones el daño no suma modificador.
      const area = typeof a.reach === "string" ? `, ${a.reach}` : "";
      const head = `${savingThrow(a.save.ability, locale)}: ${TEXT.dc[locale]} ${this.saveDc(a.save)}${area}.`;
      if (!dice) return `${head}${tail}`;
      const damage = `${average(dice.count, dice.sides)} (${a.dice})${damageType}${extra}`;
      const success = a.save.half ? ` ${TEXT.halfOnSuccess[locale]}` : "";
      return `${head} ${TEXT.failure[locale]}: ${damage}.${success}${tail}`;
    }

    if (!dice) return a.desc ?? "";
    const ability = a.ability ?? (a.kind === "ranged" ? "DEX" : "STR");
    const mod = this.mod(ability);
    const kind = a.kind === "ranged" ? TEXT.ranged[locale] : a.kind === "both" ? TEXT.both[locale] : TEXT.melee[locale];
    const options = { statBlock: true, unit: unitChoice };
    const [near, far] = typeof a.range === "number" ? [a.range] : (a.range ?? [24, 96]);
    const range = far === undefined
      ? `${TEXT.range[locale]} ${formatDistance(near, locale, options)}`
      : `${TEXT.range[locale]} ${distanceValue(near, locale, unitChoice)}/${distanceValue(far, locale, unitChoice)} ${distanceUnit(locale, options)}`;
    const melee = `${TEXT.reach[locale]} ${formatDistance(typeof a.reach === "number" ? a.reach : 1.5, locale, options)}`;
    const reach = typeof a.reach === "string"
      ? a.reach
      : a.kind === "ranged" ? range : a.kind === "both" ? `${melee} ${TEXT.or[locale]} ${range}` : melee;
    const damage = `${average(dice.count, dice.sides, mod)} (${a.dice}${mod ? ` ${mod > 0 ? "+" : "−"} ${Math.abs(mod)}` : ""})${damageType}${extra}`;
    const hit = a.hit ?? mod + this.proficiencyBonus;
    // "ft." ya termina en punto: no se duplica.
    const reachText = reach.replace(/\.$/, "");
    return `${kind}: ${signed(hit)}, ${reachText}. ${TEXT.hit[locale]}: ${damage}${sentenceEnd}`;
  }

  // ── Salida ─────────────────────────────────────────────

  toJSON(): MonsterPayload {
    const payload: MonsterPayload = {
      name: this.name, size: this.size,
      ...(this.sizeAlt ? { size_alt: this.sizeAlt } : {}), ...(this.swarm ? { swarm: this.swarm } : {}),
      type: this.type, ...(this.tag ? { tag: this.tag } : {}),
      cr: this.cr, ...(this.xpOverride !== undefined ? { xp: this.xpOverride } : {}),
      ac: this.baseAc, hd: this.hitDiceCount,
      ...this.basePayload(),
    };
    if (this.alignment !== "U") payload.align = this.alignment;
    if (this.acNote) payload.ac_note = this.acNote;
    if (Object.keys(this.speeds).length) payload.speed = { ...this.speeds };
    if (this.hover) payload.hover = true;
    if (this.speedText) payload.speed_text = this.speedText;
    if (Object.keys(this.senses).length) payload.senses = { ...this.senses };
    if (Object.keys(this.senseNotes).length) payload.sense_notes = { ...this.senseNotes };
    const lists = {
      langs: this.languages, res: this.resistances, imm: this.immunities, vuln: this.vulnerabilities,
      cond_imm: this.conditionImmunities, gear: this.gear,
    } as const;
    for (const [k, l] of Object.entries(lists)) if (l.length) (payload as unknown as Record<string, unknown>)[k] = [...l];
    if (this.lair) payload.lair = true;
    if (this.traits.length) payload.traits = [...this.traits];
    // Sin claves en `undefined`: el payload tiene que sobrevivir intacto a JSON.stringify.
    const clean = <T extends object>(x: T) => Object.fromEntries(Object.entries(x).filter(([, val]) => val !== undefined)) as T;
    if (this.actions.length) payload.actions = this.actions.map(clean);
    if (this.bonus.length) payload.bonus = [...this.bonus];
    if (this.reactions.length) payload.reactions = [...this.reactions];
    if (this.legendary.length) payload.legendary = [...this.legendary];
    if (this.description) payload.desc = this.description;
    return payload;
  }

  /**
   * Bloque de estadísticas en `locale` (por defecto `es`): nombres de tabla, textos de las acciones y
   * distancias en `unit` (por defecto, pies en inglés y metros en español y portugués). Lo que viene como texto
   * libre en el payload (nombre, tipo, rasgos, idiomas, resistencias) se muestra tal cual, salvo sus marcadores
   * de distancia, que se escriben en la unidad pedida.
   */
  toStatBlock(locale: Locale = DEFAULT_LOCALE, { unit }: { unit?: DistanceUnit } = {}): MonsterStatBlock {
    const prose = (text: string) => renderDistances(text, locale, unit);
    const join = (l: readonly string[]) => (l.length ? l.map(prose).join(", ") : undefined);
    const distance = (n: number) => formatDistance(n, locale, { statBlock: true, unit });
    // Caminar primero y el resto en el orden de `SPEEDS`, como en la SRD; el vuelo suma "(hover)".
    const speed = this.speedText !== undefined ? prose(this.speedText) : (Object.keys(SPEEDS) as SpeedKey[])
      .filter((k) => this.speeds[k] !== undefined)
      .map((k) => {
        const hover = k === "fly" && this.hover ? ` (${TEXT.hover[locale]})` : "";
        return `${SPEEDS[k][locale] ? `${SPEEDS[k][locale]} ` : ""}${distance(this.speeds[k]!)}${hover}`;
      })
      .join(", ");
    // "Darkvision 120 ft.; Passive Perception 20": la percepción pasiva va después de un punto y coma, como en la SRD 2024.
    const special = (Object.entries(this.senses) as [SenseKey, number][]).map(([k, n]) => {
      const note = this.senseNotes[k] ? ` (${prose(this.senseNotes[k])})` : "";
      return `${SENSES[k][locale]} ${distance(n)}${note}`;
    });
    const passive = `${TEXT.passivePerception[locale]} ${this.passivePerception}`;
    const senses = special.length ? `${special.join(", ")}; ${passive}` : passive;
    // En inglés el alineamiento y los daños van con mayúscula, como en la SRD; en español y portugués, en minúscula.
    const lower = (text: string) => (locale === "en" ? text : text.toLocaleLowerCase(locale));
    // Daños y condiciones de la tabla, en el idioma pedido ("Fire" → "fuego"); el texto libre queda tal cual.
    const named = <K extends string>(table: Readonly<Record<K, { readonly name: Localized }>>, l: readonly string[]) =>
      join(l.map((x) => {
        const id = findId(table, x);
        return id ? lower(table[id].name[locale]) : x;
      }));
    const kind = creatureKind({ type: this.type, size: this.size, sizeAlt: this.sizeAlt, tag: this.tag, swarm: this.swarm }, locale);
    const { average: hpAverage, formula } = this.hp;
    const asResolved = (t: TraitPayload): ResolvedAction => ({ name: prose(t.name), text: prose(t.desc ?? "") });
    // Con guarida, los PX en la guarida son los del VD siguiente: "XP 5,900, or 7,200 in lair".
    const lairXp = this.lair && /^\d+$/.test(this.cr) ? CHALLENGE_RATINGS[String(Number(this.cr) + 1)]?.xp : undefined;
    const xp = `${TEXT.xp[locale]} ${formatNumber(this.xp, locale)}${lairXp ? `, ${TEXT.or[locale]} ${formatNumber(lairXp, locale)} ${TEXT.inLair[locale]}` : ""}`;
    // "Poison, Psychic; Charmed, Frightened": daños y condiciones separados por punto y coma.
    const immunities = [named(DAMAGE_TYPES, this.immunities), named(CONDITIONS, this.conditionImmunities)]
      .filter(Boolean).join("; ") || undefined;
    return {
      name: this.name,
      line: `${kind.text}, ${lower(inGender(ALIGNMENTS[this.alignment], kind.gender, locale))}`,
      ac: `${this.baseAc}${this.acNote ? ` (${this.acNote})` : ""}`,
      hp: `${hpAverage} (${formula})`,
      initiative: `${signed(this.initiative)} (${10 + this.initiative})`,
      speed,
      abilities: Object.fromEntries(
        ABILITIES.map((a) => [a, { score: this.abilities[a], mod: signed(this.mod(a)), save: signed(this.save(a)) }]),
      ) as MonsterStatBlock["abilities"],
      skills: this.skillsAsText(locale).replace(/-(?=\d)/g, "−"),
      senses,
      languages: join(this.languages) ?? TEXT.none[locale],
      resistances: named(DAMAGE_TYPES, this.resistances),
      immunities,
      vulnerabilities: named(DAMAGE_TYPES, this.vulnerabilities),
      gear: join(this.gear),
      cr: `${this.cr} (${xp}; ${TEXT.proficiencyBonus[locale]} ${signed(this.proficiencyBonus)})`,
      traits: this.traits.map(asResolved),
      actions: this.actions.map((a) => this.resolveAction(a, locale, unit)),
      bonus: this.bonus.map(asResolved),
      reactions: this.reactions.map(asResolved),
      legendary: this.legendary.map(asResolved),
      description: this.description && prose(this.description),
    };
  }
}
