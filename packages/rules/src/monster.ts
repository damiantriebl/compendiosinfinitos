import { Creature, type CreatureBase, type CreaturePayload } from "./creature";
import {
  asInt, asList, asObject, asText, average, findId, readAbility, readAlignment, readDice, readSize, withSign,
} from "./normalize";
import { readTraits, type TraitPayload } from "./refs";
import {
  ABILITIES, ABILITY_INFO, ALIGNMENTS, CHALLENGE_RATINGS, DAMAGE_TYPES, SIZES,
  type Ability, type Alignment, type DamageType, type Size,
} from "./tables";

/** Tipo de movimiento → texto que se antepone en el bloque (caminar va sin texto). */
export const SPEEDS = { walk: "", fly: "volar", swim: "nadar", climb: "trepar", burrow: "excavar" } as const;
export const SENSES = { darkvision: "Visión en la oscuridad", blindsight: "Visión ciega", truesight: "Visión verdadera", tremorsense: "Sentido sísmico" } as const;
type SpeedKey = keyof typeof SPEEDS;
type SenseKey = keyof typeof SENSES;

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
  /** "melee" cuerpo a cuerpo (por defecto) o "ranged" a distancia. */
  kind?: "melee" | "ranged";
  /** Atributo del ataque. Por defecto STR (melee) o DEX (ranged). */
  ability?: Ability;
  /** Bonificador de ataque fijado a mano. Si falta, se calcula: modificador + competencia. */
  hit?: number;
  save?: SavePayload;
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

interface MonsterData extends CreatureBase {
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
    super(d, warnings);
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
      return [{
        name,
        kind: a.kind === "ranged" ? "ranged" : "melee",
        ability: readAbility(a.ability ?? (a as Record<string, unknown>).ab),
        hit: a.hit == null ? undefined : asInt(a.hit, -10, 30, 0, `actions.${name}.hit`, warnings),
        save: readSave(a.save, name),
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

  resolveAction(a: ActionPayload): ResolvedAction {
    const dice = readDice(a.dice);
    const damageType = a.dmg ? ` de daño ${DAMAGE_TYPES[a.dmg].name}` : "";
    const tail = a.desc ? ` ${a.desc}` : "";

    if (a.save) {
      // En las salvaciones el daño no suma modificador.
      const head = `Tirada de salvación de ${ABILITY_INFO[a.save.ability].name}: CD ${this.saveDc(a.save)}${a.reach ? `, ${a.reach}` : ""}.`;
      if (!dice) return { name: a.name, text: `${head}${tail}` };
      const damage = `${average(dice.count, dice.sides)} (${a.dice})${damageType}`;
      const success = a.save.half ? " Éxito: mitad de daño." : "";
      return { name: a.name, text: `${head} Fallo: ${damage}.${success}${tail}` };
    }

    if (!dice) return { name: a.name, text: a.desc ?? "" };
    const ability = a.ability ?? (a.kind === "ranged" ? "DEX" : "STR");
    const mod = this.mod(ability);
    const kind = a.kind === "ranged" ? "Ataque a distancia" : "Ataque cuerpo a cuerpo";
    const reach = a.reach ?? (a.kind === "ranged" ? "alcance 24/96 m" : "alcance 1,5 m");
    const damage = `${average(dice.count, dice.sides, mod)} (${a.dice}${mod ? ` ${mod > 0 ? "+" : "−"} ${Math.abs(mod)}` : ""})${damageType}`;
    const hit = a.hit ?? mod + this.proficiencyBonus;
    return { name: a.name, text: `${kind}: ${withSign(hit)}, ${reach}. Impacto: ${damage}.${tail}` };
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
    const lists = { langs: this.languages, res: this.resistances, imm: this.immunities, vuln: this.vulnerabilities, cond_imm: this.conditionImmunities } as const;
    for (const [k, l] of Object.entries(lists)) if (l.length) (payload as unknown as Record<string, unknown>)[k] = [...l];
    if (this.traits.length) payload.traits = [...this.traits];
    // Sin claves en `undefined`: el payload tiene que sobrevivir intacto a JSON.stringify.
    const clean = <T extends object>(x: T) => Object.fromEntries(Object.entries(x).filter(([, val]) => val !== undefined)) as T;
    if (this.actions.length) payload.actions = this.actions.map(clean);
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
    const asResolved = (t: TraitPayload): ResolvedAction => ({ name: t.name, text: t.desc ?? "" });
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
