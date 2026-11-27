import { ATRIBUTOS, type Atributo } from "./tablas";

/** Generador en [0, 1). Inyectable para tests y para reproducir una ficha. */
export type Azar = () => number;

/** PRNG chico y determinístico. */
export function mulberry32(semilla: number): Azar {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lo que va a hacer la tool del agente antes de llamar al modelo. */
export class Dados {
  constructor(private readonly azar: Azar = Math.random) {}

  d(caras: number): number {
    return 1 + Math.floor(this.azar() * caras);
  }

  tirar(cantidad: number, caras: number): number[] {
    return Array.from({ length: cantidad }, () => this.d(caras));
  }

  /** 4d6 y se queda con los 3 mejores (3–18). */
  cuatroD6SinMenor(): number {
    const [x, y, z] = this.tirar(4, 6).sort((p, q) => q - p);
    return x! + y! + z!;
  }

  /** 3d6 directo, para civiles más "de a pie" si se prefiere. */
  tresD6(): number {
    return this.tirar(3, 6).reduce((s, n) => s + n, 0);
  }

  /** Seis tiradas ordenadas de mayor a menor. */
  tiradaDeAtributos(metodo: "4d6" | "3d6" = "4d6"): number[] {
    const tirada = () => (metodo === "4d6" ? this.cuatroD6SinMenor() : this.tresD6());
    return Array.from({ length: 6 }, tirada).sort((p, q) => q - p);
  }

  /** Reparte las tiradas (de mayor a menor) siguiendo la prioridad de la clase. */
  static asignar(tiradas: readonly number[], prioridad: readonly Atributo[]): Record<Atributo, number> {
    if (tiradas.length !== 6) throw new Error("Se necesitan 6 tiradas.");
    const orden = [...new Set([...prioridad, ...ATRIBUTOS])];
    const ordenadas = [...tiradas].sort((p, q) => q - p);
    return Object.fromEntries(orden.map((a, i) => [a, ordenadas[i]!])) as Record<Atributo, number>;
  }
}
