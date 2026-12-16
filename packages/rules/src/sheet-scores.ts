import type { Locale } from "@repo/i18n";
import { Character, type SheetValuesRecord } from "./character";
import type { Catalog } from "./refs";
import { ABILITIES, type Ability } from "./tables";

/** Las puntuaciones escritas en la hoja (`<ab>.score`); 10 si está vacía o no es un número. */
export function sheetAbilityScores(values: Readonly<SheetValuesRecord>): Record<Ability, number> {
  const read = (raw: string | boolean | undefined) => {
    const n = typeof raw === "string" && raw.trim() ? Number(raw) : Number.NaN;
    return Number.isInteger(n) ? n : 10;
  };
  return Object.fromEntries(ABILITIES.map((a) => [a, read(values[`${a.toLowerCase()}.score`])])) as Record<Ability, number>;
}

/**
 * La hoja con otras puntuaciones y todo lo que depende de ellas recalculado (modificadores, salvaciones, skills,
 * iniciativa, CA, PG, ataques, CD de conjuros…).
 *
 * Una ida y vuelta entera por `Character` perdería lo que el payload no guarda (PG actuales, notas sueltas): por eso
 * se calcula la hoja con las puntuaciones de antes y con las nuevas, y solo se aplican las claves que cambian entre
 * las dos. Y de esas, solo las que en la hoja seguían con el valor calculado: lo escrito a mano (unos PG actuales
 * después de un golpe, un bonificador propio) se respeta.
 */
export function withAbilityScores(
  values: Readonly<SheetValuesRecord>,
  scores: Readonly<Record<Ability, number>>,
  { locale, catalog = {} }: { locale: Locale; catalog?: Catalog },
): SheetValuesRecord {
  const next: SheetValuesRecord = { ...values };
  for (const a of ABILITIES) next[`${a.toLowerCase()}.score`] = String(scores[a]);
  const expand = (v: Readonly<SheetValuesRecord>) =>
    Character.fromSheetValues({ ...v }, locale, catalog).toSheetValues({ catalog, locale });
  const before = expand(values);
  const after = expand(next);
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[key] === after[key] || values[key] !== before[key]) continue;
    if (after[key] === undefined) delete next[key];
    else next[key] = after[key];
  }
  return next;
}
