/**
 * Lo que la base no guarda de las criaturas con relato, la Farolera y el Cenizo: su lámina y la clave de su texto en
 * el diccionario (`dict.bestiary.creatures[key]`: epíteto, hábitat, tesoro, relato, tablas, encuentro y cita). El
 * nombre y la ficha salen de la base (`/bestiario/{id}`), como los de cualquier otra criatura.
 */

/** Por id de la base. Una criatura que está acá tiene doble página; las demás, una hoja sola. */
export const CREATURE_LORE: Record<number, { key: "lamplighter" | "ashwalker"; plate: { src: string; width: number; height: number } }> = {
  331: { key: "lamplighter", plate: { src: "/farolera.webp", width: 451, height: 755 } },
  332: { key: "ashwalker", plate: { src: "/cenizo.webp", width: 512, height: 455 } },
};

/**
 * Los segmentos con nombre de antes del listado (`/es/bestiario/cenizo`, `/en/bestiary/ashwalker`) → id. La página
 * de la criatura los redirige a su URL de ahora. La Farolera no está: no tenía URL propia, era la portada del tomo.
 */
export const LEGACY_CREATURE_SEGMENTS: Record<string, number> = { cenizo: 332, ashwalker: 332, cinzento: 332 };

/** Una tabla de tirada: «1d6 · La farolera lleva…» y un resultado por fila. */
export interface RollTableText {
  title: string;
  die: string;
  heading: string;
  rows: string[];
}

/** El texto de una criatura con relato, como está en el diccionario. */
export interface CreatureText {
  /** La bajada en cursiva debajo del nombre. */
  epithet: string;
  habitat: string;
  treasure: string;
  plateAlt: string;
  lore: string[];
  /** La primera va en la página izquierda, con el relato; la segunda, en la derecha, con el encuentro. */
  tables: RollTableText[];
  encounter: { title: string; text: string };
  quote: { text: string; source: string };
}
