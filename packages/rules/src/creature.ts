import { DEFAULT_LOCALE, HTML_LANG, type Locale } from "@repo/i18n";
import { asInt, readAbilities, readAbilityList, readSkills, withSign } from "./normalize";
import { ABILITIES, SKILLS, SKILL_LIST, type Ability, type Skill } from "./tables";

export type AbilityScores = Record<Ability, number>;

/** Versión del formato del payload. Sube cuando cambia de forma incompatible. */
export const PAYLOAD_VERSION = 1;

/**
 * Valores que normalmente se calculan y que el payload puede fijar. Si vienen, ganan sobre el cálculo
 * (objetos mágicos, dotes, rasgos raros). `init` iniciativa, `pp` percepción pasiva, `speed` en metros.
 */
export const OVERRIDE_KEYS = ["ac", "hp", "init", "pp", "speed"] as const;
export type OverrideKey = (typeof OVERRIDE_KEYS)[number];
export type Overrides = Partial<Record<OverrideKey, number>>;

const OVERRIDE_LIMITS: Record<OverrideKey, readonly [number, number]> = {
  ac: [1, 40], hp: [1, 9999], init: [-10, 30], pp: [1, 50], speed: [0, 300],
};

/** Lo que comparten personajes y monstruos en el payload. Nada calculado, salvo lo que se fije en `over`. */
export interface CreaturePayload {
  /** Versión del formato (`PAYLOAD_VERSION`). */
  v?: number;
  /** Puntuaciones por acrónimo. Las pone la tool de dados (personajes) o el modelo (monstruos). */
  abilities: AbilityScores;
  /** Pericias con competencia, por acrónimo: ["ATH", "PER"]. */
  prof?: Skill[];
  /** Pericias con maestría (competencia doble). Implican competencia. */
  expertise?: Skill[];
  /** Salvaciones con competencia. Monstruos: todas. Personajes: las que se suman a las de la clase (dotes). */
  saves?: Ability[];
  /** Valores fijados a mano: ganan sobre el cálculo. */
  over?: Overrides;
}

/** Lo que `readBase` le entrega al constructor. */
export interface CreatureBase {
  abilities: AbilityScores;
  proficiencies: Skill[];
  expertise: Skill[];
  saves: Ability[];
  overrides: Overrides;
}

export abstract class Creature {
  readonly abilities: Readonly<AbilityScores>;
  readonly proficiencies: ReadonlySet<Skill>;
  readonly expertise: ReadonlySet<Skill>;
  /** Salvaciones con competencia que vienen en el payload. */
  readonly extraSaves: ReadonlySet<Ability>;
  /** Valores fijados en el payload: ganan sobre el cálculo. */
  readonly overrides: Readonly<Overrides>;
  /** Lo que se corrigió o descartó al normalizar. No rompe; sirve para loguear y para reintentar el prompt. */
  readonly warnings: readonly string[];

  protected constructor(base: CreatureBase, warnings: string[]) {
    const prof = new Set(base.proficiencies);
    const exp = new Set<Skill>();
    for (const s of base.expertise) {
      if (!prof.has(s)) {
        warnings.push(`expertise: ${s} sin competencia; se agrega la competencia.`);
        prof.add(s);
      }
      exp.add(s);
    }
    this.abilities = Object.freeze({ ...base.abilities });
    this.proficiencies = prof;
    this.expertise = exp;
    this.extraSaves = new Set(base.saves);
    this.overrides = Object.freeze({ ...base.overrides });
    this.warnings = warnings;
  }

  /** Personajes: por nivel. Monstruos: por VD. */
  abstract get proficiencyBonus(): number;
  /** Personajes: las de la clase inicial más las del payload. Monstruos: las del payload. */
  abstract get saveProficiencies(): ReadonlySet<Ability>;
  /** Forma compacta para la API. `JSON.stringify(creature)` la usa. */
  abstract toJSON(): CreaturePayload;

  static modifier(score: number): number {
    return Math.floor((score - 10) / 2);
  }

  mod(a: Ability): number {
    return Creature.modifier(this.abilities[a]);
  }

  save(a: Ability): number {
    return this.mod(a) + (this.saveProficiencies.has(a) ? this.proficiencyBonus : 0);
  }

  /** Valor de una pericia: modificador + competencia (×2 con maestría). */
  skillValue(s: Skill): number {
    const times = this.expertise.has(s) ? 2 : this.proficiencies.has(s) ? 1 : 0;
    return this.mod(SKILLS[s].ability) + times * this.proficiencyBonus;
  }

  get initiative(): number {
    return this.overrides.init ?? this.mod("DEX");
  }

  get passivePerception(): number {
    return this.overrides.pp ?? 10 + this.skillValue("PER");
  }

  /** "Percepción +5, Sigilo +4": solo las que tienen competencia, en orden alfabético (del idioma) como en los bloques. */
  skillsAsText(locale: Locale = DEFAULT_LOCALE): string {
    return SKILL_LIST.filter((s) => this.proficiencies.has(s))
      .map((s) => `${SKILLS[s].name[locale]} ${withSign(this.skillValue(s))}`)
      .sort((a, b) => a.localeCompare(b, HTML_LANG[locale]))
      .join(", ");
  }

  protected basePayload(): CreaturePayload {
    const sorted = (set: ReadonlySet<Skill>) => SKILL_LIST.filter((s) => set.has(s));
    const payload: CreaturePayload = { v: PAYLOAD_VERSION, abilities: { ...this.abilities } };
    if (this.proficiencies.size) payload.prof = sorted(this.proficiencies);
    if (this.expertise.size) payload.expertise = sorted(this.expertise);
    if (this.extraSaves.size) payload.saves = ABILITIES.filter((a) => this.extraSaves.has(a));
    if (Object.keys(this.overrides).length) payload.over = { ...this.overrides };
    return payload;
  }

  /**
   * Lectura compartida para los `fromPayload` de las subclases.
   * Acepta también las claves cortas anteriores (`ab`, `exp`) por si el modelo las emite.
   */
  protected static readBase(o: Record<string, unknown>, warnings: string[]): CreatureBase {
    if (o.v != null && Number(o.v) !== PAYLOAD_VERSION) {
      warnings.push(`v: versión ${String(o.v)} distinta de la ${PAYLOAD_VERSION}; se lee como ${PAYLOAD_VERSION}.`);
    }
    const rawOver = o.over && typeof o.over === "object" ? (o.over as Record<string, unknown>) : {};
    const overrides: Overrides = {};
    for (const k of OVERRIDE_KEYS) {
      const [min, max] = OVERRIDE_LIMITS[k];
      if (rawOver[k] != null) overrides[k] = asInt(rawOver[k], min, max, min, `over.${k}`, warnings);
    }
    for (const k of Object.keys(rawOver)) {
      if (!(OVERRIDE_KEYS as readonly string[]).includes(k)) warnings.push(`over: «${k}» no se puede fijar; se ignora.`);
    }
    return {
      abilities: readAbilities(o.abilities ?? o.ab, warnings),
      proficiencies: readSkills(o.prof, "prof", warnings),
      expertise: readSkills(o.expertise ?? o.exp, "expertise", warnings),
      saves: readAbilityList(o.saves, "saves", warnings),
      overrides,
    };
  }
}
