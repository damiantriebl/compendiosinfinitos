import { Creature, type AbilityScores, type CreaturePayload } from "./creature";
import {
  asInt, asList, asObject, asText, average, findId, readAbility, readAbilityList, readAlignment, readDice, readSize, withSign,
} from "./normalize";
import {
  ABILITIES, ALIGNMENTS, CHALLENGE_RATINGS, DAMAGE_TYPES, SIZES,
  type Ability, type Alignment, type DamageType, type Size, type Skill,
} from "./tables";

/** Tipo de movimiento → texto que se antepone en el bloque (caminar va sin texto). */
export const SPEEDS = { walk: "", fly: "volar", swim: "nadar", climb: "trepar", burrow: "excavar" } as const;
export const SENSES = { darkvision: "Visión en la oscuridad", blindsight: "Visión ciega", truesight: "Visión verdadera", tremorsense: "Sentido sísmico" } as const;
type SpeedKey = keyof typeof SPEEDS;
type SenseKey = keyof typeof SENSES;

export interface TraitPayload { name: string; desc: string }

/** Acción. Si trae `dice`, es un ataque: bonificador y daño se calculan. Si no, es solo texto (Multiataque…). */
export interface ActionPayload {
  name: string;
  /** "melee" cuerpo a cuerpo (por defecto) o "ranged" a distancia. */
  kind?: "melee" | "ranged";
  /** Atributo del ataque. Por defecto STR (melee) o DEX (ranged). */
  ab?: Ability;
  dice?: string;
  dmg?: DamageType;
  reach?: string;
  desc?: string;
}

export interface MonsterPayload extends CreaturePayload {
  name: string;
  size: Size;
  /** Tipo de criatura (texto que se muestra): Bestia, Dragón, No muerto, … */
  type: string;
  align?: Alignment;
  /** Valor de desafío: "1/4", "5". De acá salen competencia y PX. */
  cr: string;
  /** La CA de un monstruo no se deduce (armadura natural): viaja. `ac_note` es la nota ("armadura natural"). */
  ac: number;
  ac_note?: string;
  /** Cantidad de dados de golpe. El dado sale del tamaño y el bono de CON. */
  hd: number;
  speed?: Partial<Record<SpeedKey, number>>;
  senses?: Partial<Record<SenseKey, number>>;
  /** Los monstruos eligen salvaciones: viajan (en civiles salen de la clase). */
  saves?: Ability[];
  langs?: string[];
  res?: string[];
  imm?: string[];
  vuln?: string[];
  /** Inmunidad a condiciones. */
  cond_imm?: string[];
  traits?: TraitPayload[];
  actions?: ActionPayload[];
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
  cr: string;
  traits: ResolvedAction[];
  actions: ResolvedAction[];
  reactions: ResolvedAction[];
  legendary: ResolvedAction[];
  description?: string;
}

interface MonsterData {
  abilities: AbilityScores;
  proficiencies: Skill[];
  expertise: Skill[];
  name: string;
  size: Size;
  type: string;
  alignment: Alignment;
  cr: string;
  ac: number;
  acNote?: string;
  hitDiceCount: number;
  speeds: Partial<Record<SpeedKey, number>>;
  senses: Partial<Record<SenseKey, number>>;
  saves: Ability[];
  languages: string[];
  resistances: string[];
  immunities: string[];
  vulnerabilities: string[];
  conditionImmunities: string[];
  traits: TraitPayload[];
  actions: ActionPayload[];
  reactions: TraitPayload[];
  legendary: TraitPayload[];
  description?: string;
}

const meters = (n: number) => `${String(n).replace(".", ",")} m`;

export class Monster extends Creature {
  readonly name: string;
  readonly size: Size;
  readonly type: string;
  readonly alignment: Alignment;
  readonly cr: string;
  readonly baseAc: number;
  readonly acNote?: string;
  readonly hitDiceCount: number;
  readonly speeds: Readonly<Partial<Record<SpeedKey, number>>>;
  readonly senses: Readonly<Partial<Record<SenseKey, number>>>;
  readonly saves: ReadonlySet<Ability>;
  readonly languages: readonly string[];
  readonly resistances: readonly string[];
  readonly immunities: readonly string[];
  readonly vulnerabilities: readonly string[];
  readonly conditionImmunities: readonly string[];
  readonly traits: readonly TraitPayload[];
  readonly actions: readonly ActionPayload[];
  readonly reactions: readonly TraitPayload[];
  readonly legendary: readonly TraitPayload[];
  readonly description?: string;

  private constructor(d: MonsterData, warnings: string[]) {
    super(d.abilities, d.proficiencies, d.expertise, warnings);
    this.name = d.name;
    this.size = d.size;
    this.type = d.type;
    this.alignment = d.alignment;
    this.cr = d.cr;
    this.baseAc = d.ac;
    this.acNote = d.acNote;
    this.hitDiceCount = d.hitDiceCount;
    this.speeds = d.speeds;
    this.senses = d.senses;
    this.saves = new Set(d.saves);
    this.languages = d.languages;
    this.resistances = d.resistances;
    this.immunities = d.immunities;
    this.vulnerabilities = d.vulnerabilities;
    this.conditionImmunities = d.conditionImmunities;
    this.traits = d.traits;
    this.actions = d.actions;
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
    const numbers = <K extends string>(raw: unknown, keys: readonly K[], field: string) => {
      const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return Object.fromEntries(
        keys.filter((k) => r[k] != null).map((k) => [k, asInt(r[k], 0, 300, 0, `${field}.${k}`, warnings)]),
      ) as Partial<Record<K, number>>;
    };
    const traits = (raw: unknown, field: string): TraitPayload[] =>
      (Array.isArray(raw) ? raw : []).flatMap((x) => {
        const name = asText((x as TraitPayload)?.name, 60);
        const desc = asText((x as TraitPayload)?.desc);
        if (name && desc) return [{ name, desc }];
        warnings.push(`${field}: rasgo sin nombre o descripción; se descarta.`);
        return [];
      });
    const actions = (Array.isArray(o.actions) ? o.actions : []).flatMap((x): ActionPayload[] => {
      const a = x as Partial<Record<keyof ActionPayload, unknown>>;
      const name = asText(a?.name, 60);
      if (!name) return (warnings.push("actions: acción sin nombre; se descarta."), []);
      if (a.dice != null && !readDice(a.dice)) warnings.push(`actions.${name}: dados «${String(a.dice)}» inválidos; queda solo el texto.`);
      const dmg = findId(DAMAGE_TYPES, a.dmg);
      if (a.dmg != null && !dmg) warnings.push(`actions.${name}: tipo de daño «${String(a.dmg)}» desconocido; se omite.`);
      return [{
        name,
        kind: a.kind === "ranged" ? "ranged" : "melee",
        ab: readAbility(a.ab),
        dice: readDice(a.dice) ? (a.dice as string) : undefined,
        dmg,
        reach: asText(a.reach, 30),
        desc: asText(a.desc),
      }];
    });

    return new Monster(
      {
        ...base,
        name: asText(o.name, 80) ?? "Criatura sin nombre",
        size,
        type: asText(o.type, 40) ?? "Monstruosidad",
        alignment: readAlignment(o.align) ?? "U",
        cr,
        ac: asInt(o.ac, 1, 30, 10, "ac", warnings),
        acNote: asText(o.ac_note, 40),
        hitDiceCount: asInt(o.hd, 1, 99, 1, "hd", warnings),
        speeds: { walk: 9, ...numbers(o.speed, Object.keys(SPEEDS) as SpeedKey[], "speed") },
        senses: numbers(o.senses, Object.keys(SENSES) as SenseKey[], "senses"),
        saves: readAbilityList(o.saves, "saves", warnings),
        languages: asList(o.langs),
        resistances: asList(o.res),
        immunities: asList(o.imm),
        vulnerabilities: asList(o.vuln),
        conditionImmunities: asList(o.cond_imm),
        traits: traits(o.traits, "traits"),
        actions,
        reactions: traits(o.reactions, "reactions"),
        legendary: traits(o.legendary, "legendary"),
        description: asText(o.desc),
      },
      warnings,
    );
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
    return CHALLENGE_RATINGS[this.cr]!.xp;
  }

  get saveProficiencies(): ReadonlySet<Ability> {
    return this.saves;
  }

  get hitDie(): number {
    return SIZES[this.size].hitDie;
  }

  /** PG promedio y fórmula: "45 (6d10 + 12)". */
  get hp(): { average: number; formula: string } {
    const n = this.hitDiceCount;
    const extra = n * this.mod("CON");
    return {
      average: Math.max(1, average(n, this.hitDie, extra)),
      formula: `${n}d${this.hitDie}${extra ? ` ${extra > 0 ? "+" : "−"} ${Math.abs(extra)}` : ""}`,
    };
  }

  /** Percepción pasiva incluye competencia en PER si la tiene (heredado de Creature). */

  resolveAction(a: ActionPayload): ResolvedAction {
    const dice = readDice(a.dice);
    if (!dice) return { name: a.name, text: a.desc ?? "" };
    const ability = a.ab ?? (a.kind === "ranged" ? "DEX" : "STR");
    const mod = this.mod(ability);
    const kind = a.kind === "ranged" ? "Ataque a distancia" : "Ataque cuerpo a cuerpo";
    const reach = a.reach ?? (a.kind === "ranged" ? "alcance 24/96 m" : "alcance 1,5 m");
    const damage = `${average(dice.count, dice.sides, mod)} (${a.dice}${mod ? ` ${mod > 0 ? "+" : "−"} ${Math.abs(mod)}` : ""})${a.dmg ? ` de daño ${DAMAGE_TYPES[a.dmg].name}` : ""}`;
    const text = `${kind}: ${withSign(mod + this.proficiencyBonus)}, ${reach}. Impacto: ${damage}.${a.desc ? ` ${a.desc}` : ""}`;
    return { name: a.name, text };
  }

  // ── Salida ─────────────────────────────────────────────

  toJSON(): MonsterPayload {
    const payload: MonsterPayload = {
      name: this.name, size: this.size, type: this.type, cr: this.cr, ac: this.baseAc, hd: this.hitDiceCount,
      ...this.basePayload(),
    };
    if (this.alignment !== "U") payload.align = this.alignment;
    if (this.acNote) payload.ac_note = this.acNote;
    if (Object.keys(this.speeds).length) payload.speed = { ...this.speeds };
    if (Object.keys(this.senses).length) payload.senses = { ...this.senses };
    if (this.saves.size) payload.saves = ABILITIES.filter((a) => this.saves.has(a));
    const lists = { langs: this.languages, res: this.resistances, imm: this.immunities, vuln: this.vulnerabilities, cond_imm: this.conditionImmunities } as const;
    for (const [k, l] of Object.entries(lists)) if (l.length) (payload as unknown as Record<string, unknown>)[k] = [...l];
    if (this.traits.length) payload.traits = [...this.traits];
    if (this.actions.length) payload.actions = [...this.actions];
    if (this.reactions.length) payload.reactions = [...this.reactions];
    if (this.legendary.length) payload.legendary = [...this.legendary];
    if (this.description) payload.desc = this.description;
    return payload;
  }

  toStatBlock(): MonsterStatBlock {
    const join = (l: readonly string[]) => (l.length ? l.join(", ") : undefined);
    const speed = (Object.entries(this.speeds) as [SpeedKey, number][])
      .map(([k, n]) => `${SPEEDS[k] ? `${SPEEDS[k]} ` : ""}${meters(n)}`)
      .join(", ");
    const senses = [
      ...(Object.entries(this.senses) as [SenseKey, number][]).map(([k, n]) => `${SENSES[k]} ${meters(n)}`),
      `Percepción pasiva ${this.passivePerception}`,
    ].join(", ");
    const { average: hpAverage, formula } = this.hp;
    const asResolved = (t: TraitPayload): ResolvedAction => ({ name: t.name, text: t.desc });
    return {
      name: this.name,
      line: `${SIZES[this.size].name} ${this.type.toLowerCase()}, ${ALIGNMENTS[this.alignment].name.toLowerCase()}`,
      ac: `${this.baseAc}${this.acNote ? ` (${this.acNote})` : ""}`,
      hp: `${hpAverage} (${formula})`,
      initiative: `${withSign(this.initiative)} (${10 + this.initiative})`,
      speed,
      abilities: Object.fromEntries(
        ABILITIES.map((a) => [a, { score: this.abilities[a], mod: withSign(this.mod(a)), save: withSign(this.save(a)) }]),
      ) as MonsterStatBlock["abilities"],
      skills: this.skillsAsText(),
      senses,
      languages: join(this.languages) ?? "—",
      resistances: join(this.resistances),
      immunities: join([...this.immunities, ...this.conditionImmunities]),
      vulnerabilities: join(this.vulnerabilities),
      cr: `${this.cr} (PX ${this.xp.toLocaleString("es-AR")}; BC ${withSign(this.proficiencyBonus)})`,
      traits: this.traits.map(asResolved),
      actions: this.actions.map((a) => this.resolveAction(a)),
      reactions: this.reactions.map(asResolved),
      legendary: this.legendary.map(asResolved),
      description: this.description,
    };
  }
}
