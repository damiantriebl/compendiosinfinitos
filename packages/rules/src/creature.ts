import { readAbilities, readSkills, withSign } from "./normalize";
import { SKILLS, SKILL_LIST, type Ability, type Skill } from "./tables";

export type AbilityScores = Record<Ability, number>;

/** Lo que comparten civiles y monstruos en el payload. Nada calculado. */
export interface CreaturePayload {
  /** Puntuaciones por acrónimo. Las pone la tool de dados (civiles) o el modelo (monstruos). */
  ab: AbilityScores;
  /** Pericias con competencia, por acrónimo: ["ATH", "PER"]. */
  prof?: Skill[];
  /** Pericias con maestría (competencia doble). Implican competencia. */
  exp?: Skill[];
}

export abstract class Creature {
  readonly abilities: Readonly<AbilityScores>;
  readonly proficiencies: ReadonlySet<Skill>;
  readonly expertise: ReadonlySet<Skill>;
  /** Lo que se corrigió o descartó al normalizar. No rompe; sirve para loguear y para reintentar el prompt. */
  readonly warnings: readonly string[];

  protected constructor(abilities: AbilityScores, proficiencies: Iterable<Skill>, expertise: Iterable<Skill>, warnings: string[]) {
    const prof = new Set(proficiencies);
    const exp = new Set<Skill>();
    for (const s of expertise) {
      if (!prof.has(s)) {
        warnings.push(`exp: ${s} sin competencia; se agrega la competencia.`);
        prof.add(s);
      }
      exp.add(s);
    }
    this.abilities = Object.freeze({ ...abilities });
    this.proficiencies = prof;
    this.expertise = exp;
    this.warnings = warnings;
  }

  /** Civiles: por nivel. Monstruos: por VD. */
  abstract get proficiencyBonus(): number;
  /** Civiles: salen de la clase. Monstruos: vienen en el payload. */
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
    return this.mod("DEX");
  }

  get passivePerception(): number {
    return 10 + this.skillValue("PER");
  }

  /** "Percepción +5, Sigilo +4": solo las que tienen competencia, en orden alfabético como en los bloques. */
  skillsAsText(): string {
    return SKILL_LIST.filter((s) => this.proficiencies.has(s))
      .map((s) => `${SKILLS[s].name} ${withSign(this.skillValue(s))}`)
      .sort((a, b) => a.localeCompare(b, "es"))
      .join(", ");
  }

  protected basePayload(): CreaturePayload {
    const sorted = (set: ReadonlySet<Skill>) => SKILL_LIST.filter((s) => set.has(s));
    const payload: CreaturePayload = { ab: { ...this.abilities } };
    if (this.proficiencies.size) payload.prof = sorted(this.proficiencies);
    if (this.expertise.size) payload.exp = sorted(this.expertise);
    return payload;
  }

  /** Lectura compartida de ab/prof/exp para los `fromPayload` de las subclases. */
  protected static readBase(o: Record<string, unknown>, warnings: string[]) {
    return {
      abilities: readAbilities(o.ab, warnings),
      proficiencies: readSkills(o.prof, "prof", warnings),
      expertise: readSkills(o.exp, "exp", warnings),
    };
  }
}
