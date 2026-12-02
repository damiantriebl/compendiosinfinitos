import { ABILITIES, type Ability } from "./tables";

/** Generador en [0, 1). Inyectable para tests y para reproducir una ficha. */
export type Rng = () => number;

/** PRNG chico y determinístico. */
export function mulberry32(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lo que va a hacer la tool del agente antes de llamar al modelo. */
export class Dice {
  constructor(private readonly rng: Rng = Math.random) {}

  d(sides: number): number {
    return 1 + Math.floor(this.rng() * sides);
  }

  roll(count: number, sides: number): number[] {
    return Array.from({ length: count }, () => this.d(sides));
  }

  /** 4d6 y se queda con los 3 mejores (3–18). */
  fourD6DropLowest(): number {
    const [x, y, z] = this.roll(4, 6).sort((p, q) => q - p);
    return x! + y! + z!;
  }

  /** 3d6 directo, para personajes más "de a pie" si se prefiere. */
  threeD6(): number {
    return this.roll(3, 6).reduce((s, n) => s + n, 0);
  }

  /** Seis tiradas ordenadas de mayor a menor. */
  rollAbilityScores(method: "4d6" | "3d6" = "4d6"): number[] {
    const rollOne = () => (method === "4d6" ? this.fourD6DropLowest() : this.threeD6());
    return Array.from({ length: 6 }, rollOne).sort((p, q) => q - p);
  }

  /** Reparte las tiradas (de mayor a menor) siguiendo la prioridad de la clase. */
  static assign(rolls: readonly number[], priority: readonly Ability[]): Record<Ability, number> {
    if (rolls.length !== 6) throw new Error("Se necesitan 6 tiradas.");
    const order = [...new Set([...priority, ...ABILITIES])];
    const sorted = [...rolls].sort((p, q) => q - p);
    return Object.fromEntries(order.map((a, i) => [a, sorted[i]!])) as Record<Ability, number>;
  }
}
