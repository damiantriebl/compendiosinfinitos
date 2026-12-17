import { SENSES, SPEEDS } from "./monster";
import {
  ABILITIES, ALIGNMENTS, CHALLENGE_RATING_LIST, CONDITIONS, CREATURE_TYPES, DAMAGE_TYPES, LANGUAGES, SIZES, SKILLS,
} from "./tables";

/** Los ids que acepta cada filtro del Bestiario. La API los lee de `apps/api/schemas/bestiary-filters.json`. */
export interface BestiaryFiltersJson {
  types: string[];
  sizes: string[];
  alignments: string[];
  damage_types: string[];
  conditions: string[];
  abilities: string[];
  skills: string[];
  /** Movimientos además de caminar, y `hover` (volar sin caer), que en el payload es un booleano aparte. */
  movements: string[];
  senses: string[];
  languages: string[];
  challenge_ratings: string[];
}

/**
 * Arma el JSON que la API usa para validar los filtros. Sale de las mismas tablas que usa la web, así la API no copia
 * listas a mano: si se agrega un tipo o un idioma acá y no se regenera el JSON, falla el test de snapshot.
 */
export function bestiaryFiltersJson(): BestiaryFiltersJson {
  return {
    types: Object.keys(CREATURE_TYPES),
    sizes: Object.keys(SIZES),
    alignments: Object.keys(ALIGNMENTS),
    damage_types: Object.keys(DAMAGE_TYPES),
    conditions: Object.keys(CONDITIONS),
    abilities: [...ABILITIES],
    skills: Object.keys(SKILLS),
    movements: [...Object.keys(SPEEDS).filter((key) => key !== "walk"), "hover"],
    senses: Object.keys(SENSES),
    languages: Object.keys(LANGUAGES),
    challenge_ratings: [...CHALLENGE_RATING_LIST],
  };
}
