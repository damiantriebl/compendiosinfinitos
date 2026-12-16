import type { Locale } from "@repo/i18n";
import { Monster, type ActionPayload, type MonsterPayload, type MonsterStatBlock } from "@repo/rules";
import type { ReactNode } from "react";
import { ICON_STROKE } from "../_compendium/tomes";

/**
 * Las criaturas del Bestiario. Cada una tiene dos mitades:
 *
 * - acá, lo que no depende del idioma: la lámina, el ícono del índice y los números de la ficha (`stats`);
 * - en el diccionario (`dict.bestiary.creatures[id]`), todo el texto: nombre, relato, tablas, cita y los nombres y
 *   descripciones de rasgos y acciones.
 *
 * `creatureStatBlock` junta las dos y le pide la ficha a `Monster` (`@repo/rules`), que calcula modificadores,
 * salvaciones, PG, bonificadores de ataque y CD: en ningún lado se escribe un número derivado a mano.
 */

/** En orden de página. El id es el segmento canónico de la ruta (`/bestiary/ashwalker`) y la clave del diccionario. */
export const CREATURE_IDS = ["lamplighter", "ashwalker"] as const;
export type CreatureId = (typeof CREATURE_IDS)[number];

export const isCreatureId = (value: string): value is CreatureId => (CREATURE_IDS as readonly string[]).includes(value);

/** Ruta canónica de una criatura. La primera es la portada del tomo (`/bestiary`), como las armas en la Forja. */
export const creaturePath = (id: CreatureId) => (id === CREATURE_IDS[0] ? "/bestiary" : `/bestiary/${id}`);

/** Una tabla de tirada: «1d6 · La farolera lleva…» y un resultado por fila. */
export interface RollTableText {
  title: string;
  die: string;
  heading: string;
  rows: string[];
}

/** El texto de una criatura, como está en el diccionario. */
export interface CreatureText {
  name: string;
  /** La bajada en cursiva debajo del nombre. */
  epithet: string;
  /** «Espíritu menor»: la línea de su tarjeta en el índice. */
  kind: string;
  habitat: string;
  treasure: string;
  plateAlt: string;
  lore: string[];
  /** La primera va en la página izquierda, con el relato; la segunda, en la derecha, con el encuentro. */
  tables: RollTableText[];
  encounter: { title: string; text: string };
  quote: { text: string; source: string };
  stat: {
    languages: string[];
    resistances: string[];
    immunities: string[];
    conditionImmunities: string[];
    traits: { name: string; desc: string }[];
    /**
     * En el mismo orden que `stats.actions`. `reach` y `desc` vacíos = sin ese dato. `reach` es corto («alcance 3 m»,
     * «emanación de 6 m»): `Monster` lo corta a los 30 caracteres; lo que no entre va en `desc`.
     */
    actions: { name: string; reach: string; desc: string }[];
  };
}

/** La parte de una acción que no es texto: tipo de ataque, dados, salvación. */
type ActionRule = Omit<ActionPayload, "name" | "reach" | "desc">;

/** Los números de la ficha. El texto (nombre, idiomas, rasgos…) lo pone el diccionario. */
type CreatureStats = Pick<
  MonsterPayload,
  "size" | "type" | "align" | "cr" | "ac" | "hd" | "abilities" | "prof" | "expertise" | "saves" | "speed" | "senses"
> & { actions: ActionRule[] };

interface CreatureEntry {
  /** La lámina, en `public/`, con el fondo transparente. Si es apaisada, la página la pone arriba del relato. */
  plate: { src: string; width: number; height: number };
  /** Ícono de línea para la tarjeta del índice, como los de los tomos. */
  icon: ReactNode;
  stats: CreatureStats;
}

export const CREATURES: Record<CreatureId, CreatureEntry> = {
  lamplighter: {
    plate: { src: "/farolera.webp", width: 451, height: 755 },
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M24 4v5M17 9h14M19 9c-6 4-7 9-7 14h24c0-5-1-10-7-14" />
        <path d="M12 23l3 17h18l3-17M14 44h20" />
        <path d="M24 28c-3 3-3 6 0 8c3-2 3-5 0-8Z" />
      </svg>
    ),
    stats: {
      size: "M",
      type: "fey",
      align: "N",
      cr: "1",
      ac: 13,
      hd: 6,
      abilities: { STR: 8, DEX: 16, CON: 10, INT: 12, WIS: 15, CHA: 17 },
      prof: ["DEC", "PER"],
      saves: ["WIS", "CHA"],
      speed: { walk: 9, fly: 9 },
      senses: { darkvision: 18 },
      actions: [
        // Brasa del farol.
        { kind: "ranged", ability: "DEX", dice: "2d6", dmg: "fire" },
        // Camino torcido: la CD sale de su Carisma.
        { save: { ability: "WIS", from: "CHA" }, dice: "2d8", dmg: "psychic" },
        // Apagar la luz: solo texto.
        {},
      ],
    },
  },
  ashwalker: {
    plate: { src: "/cenizo.webp", width: 512, height: 455 },
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M19 12c0-3 2-5 5-5s5 2 5 5-2 4-5 4-5-1-5-4Z" />
        <path d="M15 23c0-4 4-7 9-7s9 3 9 7-4 6-9 6-9-2-9-6Z" />
        <path d="M9 37c0-5 6-8 15-8s15 3 15 8-6 7-15 7-15-2-15-7Z" />
      </svg>
    ),
    stats: {
      size: "H",
      type: "monstrosity",
      cr: "5",
      ac: 15,
      hd: 12,
      abilities: { STR: 21, DEX: 10, CON: 17, INT: 3, WIS: 14, CHA: 6 },
      prof: ["PER", "STE"],
      saves: ["CON", "WIS"],
      speed: { walk: 12, burrow: 6 },
      senses: { tremorsense: 36 },
      actions: [
        // Ataque múltiple: solo texto.
        {},
        // Embestida.
        { dice: "2d12", dmg: "bludgeoning" },
        // Pisotón.
        { dice: "2d10", dmg: "bludgeoning" },
        // Nube de sal.
        { save: { ability: "CON", from: "CON", half: true }, dice: "6d6", dmg: "necrotic" },
      ],
    },
  },
};

/** Largo máximo del alcance de una acción: el que acepta `Monster.fromPayload`. */
const MAX_REACH = 30;

/** La ficha de una criatura en `locale`: los números de `CREATURES` con el texto del diccionario, ya calculada. */
export function creatureStatBlock(id: CreatureId, text: CreatureText, locale: Locale): MonsterStatBlock {
  const { stats } = CREATURES[id];
  const { actions: rules, ...numbers } = stats;
  if (rules.length !== text.stat.actions.length) {
    // Las acciones se emparejan por posición: una de más o de menos en un idioma mezclaría nombres con dados ajenos.
    throw new Error(`bestiary: «${id}» tiene ${rules.length} acciones y el diccionario (${locale}) trae ${text.stat.actions.length}.`);
  }
  const payload: MonsterPayload = {
    ...numbers,
    name: text.name,
    langs: text.stat.languages,
    res: text.stat.resistances,
    imm: text.stat.immunities,
    cond_imm: text.stat.conditionImmunities,
    traits: text.stat.traits,
    actions: rules.map((rule, i) => {
      const { name, reach, desc } = text.stat.actions[i]!;
      // `Monster` cortaría el texto sin avisar: mejor que falle el build.
      if (reach.length > MAX_REACH) throw new Error(`bestiary: el alcance de «${name}» (${locale}) pasa de ${MAX_REACH} caracteres; lo demás va en desc.`);
      return { ...rule, name, reach: reach || undefined, desc: desc || undefined };
    }),
  };
  return Monster.fromPayload(payload).toStatBlock(locale);
}
