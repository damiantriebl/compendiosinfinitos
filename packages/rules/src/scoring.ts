import { ABILITIES, type Ability } from "./tables";

/**
 * Cómo se generan las puntuaciones de un personaje. Espejo de `AbilityMethod` en `apps/api/agents/abilities.py`.
 * - `standard`: 4d6 descartando el dado más bajo; la gente común (`civilian`), 3d6.
 * - `heroic`: 7 grupos de 4d6 volviendo a tirar los 1 y descartando el dado más bajo; se descarta el grupo más bajo.
 * - `points`: compra de puntos (point buy), 27 puntos con puntuaciones de 8 a 15.
 */
export const ABILITY_METHODS = ["standard", "heroic", "points"] as const;
export type AbilityMethod = (typeof ABILITY_METHODS)[number];

/** Un método conocido, o `undefined`: un valor inventado no rompe la ficha. */
export function asAbilityMethod(raw: unknown): AbilityMethod | undefined {
  return ABILITY_METHODS.find((m) => m === raw);
}

/** Point buy de D&D 2024: cuánto cuesta cada puntuación. */
export const POINT_BUY_COSTS: Readonly<Record<number, number>> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;
/** El arreglo que reparte el generador, de mayor a menor: cuesta justo 27. */
export const POINT_BUY_ARRAY = [15, 14, 13, 12, 10, 8] as const;

/** Lo que cuestan las puntuaciones, o `undefined` si alguna está fuera de 8–15. */
export function pointBuyCost(scores: Partial<Record<Ability, number>>): number | undefined {
  let total = 0;
  for (const ability of ABILITIES) {
    const cost = POINT_BUY_COSTS[scores[ability] ?? Number.NaN];
    if (cost === undefined) return undefined;
    total += cost;
  }
  return total;
}

/** Las seis puntuaciones entran en la compra de puntos: todas entre 8 y 15 y sin pasarse de 27. */
export function isPointBuy(scores: Partial<Record<Ability, number>>): boolean {
  const cost = pointBuyCost(scores);
  return cost !== undefined && cost <= POINT_BUY_BUDGET;
}
