/**
 * Qué se puede escribir en cada campo de texto de la hoja. Un solo lugar para los rangos: las secciones eligen el
 * control con `fieldFormat(key)` y lo que no figura acá sigue siendo texto libre.
 */
import { FIELDS } from "../generated/fields.gen";
import type { NumberFormat } from "../primitives/number-format";

export type FieldFormat =
  /** Número con flechas (`NumberField`). */
  | { control: "number"; format: NumberFormat }
  /** Lista cerrada (`SelectField`): tamaño, alineamiento, atributo de lanzamiento. */
  | { control: "select" }
  /** Lista con texto libre (`ComboField`): especie, trasfondo, subclase. */
  | { control: "combo" }
  /** Dados de golpe: solo cifras, «d», «+» y espacios («3d10 + 2d6»). */
  | { control: "dice" };

const int = (min: number, max: number): FieldFormat => ({ control: "number", format: { kind: "int", min, max } });
const signed = (min: number, max: number): FieldFormat => ({ control: "number", format: { kind: "signed", min, max } });

/** Bonificadores (modificador, salvación, habilidad, iniciativa, ataque de conjuro). */
const BONUS = signed(-10, 30);

/** Caracteres que acepta el campo de dados de golpe. */
export const DICE_TEXT = /^[\dd+\s]*$/i;

const ABILITY_PREFIXES = ["str", "dex", "con", "int", "wis", "cha"] as const;

/** Espacios de conjuro por nivel: tantos como casillas de «gastado» tiene su fila (4, 3, 3, 3, 3, 2, 2, 1, 1). */
const SLOT_COUNTS = new Map<string, number>();
for (const f of FIELDS) {
  const m = /^(slots_\d)\.expended_\d$/.exec(f.key);
  if (m) SLOT_COUNTS.set(m[1]!, (SLOT_COUNTS.get(m[1]!) ?? 0) + 1);
}

const FIXED: Record<string, FieldFormat> = {
  // Cabecera
  level: int(1, 20),
  xp: int(0, 355_000),
  ac: int(0, 30),
  hp_current: int(0, 999),
  hp_temp: int(0, 999),
  hp_max: int(0, 999),
  hit_dice_spent: int(0, 20),
  hit_dice_max: { control: "dice" },
  species: { control: "combo" },
  background: { control: "combo" },
  subclass: { control: "combo" },
  // Atributos
  proficiency_bonus: signed(0, 9),
  // Estadísticas rápidas
  initiative: BONUS,
  speed: { control: "number", format: { kind: "distance" } },
  size: { control: "select" },
  passive_perception: int(0, 40),
  // Conjuros
  spellcasting_ability: { control: "select" },
  spellcasting_mod: BONUS,
  spell_save_dc: int(0, 40),
  spell_attack_bonus: BONUS,
  // Página 2
  alignment: { control: "select" },
  cp: int(0, 1_000_000),
  sp: int(0, 1_000_000),
  ep: int(0, 1_000_000),
  gp: int(0, 1_000_000),
  pp: int(0, 1_000_000),
};

/** Formato del campo `key`, o `undefined` si es texto libre (nombres, notas, rasgos…). */
export function fieldFormat(key: string): FieldFormat | undefined {
  const fixed = FIXED[key];
  if (fixed) return fixed;

  const slot = /^(slots_\d)\.total$/.exec(key);
  if (slot) return int(0, SLOT_COUNTS.get(slot[1]!) ?? 4);

  if (/^cantrips_and_spells\.\d+\.level$/.test(key)) return { control: "number", format: { kind: "cantrip" } };

  const [prefix, rest] = key.split(".");
  if (rest && (ABILITY_PREFIXES as readonly string[]).includes(prefix!) && !rest.endsWith("_prof")) {
    // `<ab>.score` es la puntuación; todo lo demás del bloque (mod, salvación, habilidades) es un bonificador.
    return rest === "score" ? int(1, 30) : BONUS;
  }
  return undefined;
}
