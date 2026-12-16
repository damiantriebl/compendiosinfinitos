/**
 * JSON Schema de los payloads, generado desde las tablas: una sola fuente para TypeScript, Python y el modelo.
 * Sirve para la salida estructurada del LLM (los `enum` evitan ids inventados) y para validar en FastAPI.
 * Los archivos quedan en `apps/api/schemas/`; se regeneran con `pnpm --filter @repo/rules schema`.
 */
import { OVERRIDE_KEYS, PAYLOAD_VERSION } from "./creature";
import { COINS } from "./character";
import { SENSES, SPEEDS } from "./monster";
import { ABILITY_METHODS } from "./scoring";
import {
  ABILITIES, ALIGNMENTS, ARMOR, BACKGROUNDS, CHALLENGE_RATINGS, CLASSES, CREATURE_TYPES, DAMAGE_TYPES, HIT_DICE, SIZES,
  SKILL_LIST, SPECIES, SUBCLASSES, WEAPONS, WEAPON_PROPERTIES,
} from "./tables";

type Schema = Record<string, unknown>;

const keys = (o: object) => Object.keys(o);
const str = (description?: string): Schema => ({ type: "string", ...(description ? { description } : {}) });
const int = (minimum: number, maximum: number, description?: string): Schema =>
  ({ type: "integer", minimum, maximum, ...(description ? { description } : {}) });
const oneOfEnum = (values: readonly string[], description?: string): Schema =>
  ({ type: "string", enum: [...values], ...(description ? { description } : {}) });
const list = (items: Schema, description?: string): Schema => ({ type: "array", items, ...(description ? { description } : {}) });
const obj = (properties: Record<string, Schema>, required: string[] = [], description?: string): Schema =>
  ({ type: "object", properties, required, additionalProperties: false, ...(description ? { description } : {}) });
const numbersBy = (names: readonly string[], max: number, description: string): Schema =>
  obj(Object.fromEntries(names.map((n) => [n, int(0, max)])), [], description);

const DICE = { type: "string", pattern: "^\\d{1,2}d\\d{1,3}$", description: "Dados: \"2d6\"." };
const ability = (description?: string) => oneOfEnum(ABILITIES, description);
const trait = obj({ name: str(), desc: str() }, ["name"]);
/** Referencia a una tarjeta de la Forja (`docs/specs/forge.md`). El generador no la ve (`apps/api/agents/schemas.py`). */
const forgeRef = (description: string) => obj({ forge: { type: "integer", minimum: 1 } }, ["forge"], description);

const base = (): Record<string, Schema> => ({
  v: { const: PAYLOAD_VERSION, description: "Versión del formato." },
  abilities: obj(Object.fromEntries(ABILITIES.map((a) => [a, int(1, 30)])), [...ABILITIES], "Puntuaciones. No calcular modificadores."),
  prof: list(oneOfEnum(SKILL_LIST), "Pericias con competencia."),
  expertise: list(oneOfEnum(SKILL_LIST), "Pericias con maestría (competencia doble)."),
  saves: list(ability(), "Salvaciones con competencia. En personajes, solo las que se suman a las de la clase."),
  over: numbersBy(OVERRIDE_KEYS, 9999, "Solo si un valor NO sale del cálculo normal (objeto mágico, dote). Si no, omitir."),
});

export function characterPayloadSchema(): Schema {
  const classId = { anyOf: [oneOfEnum(keys(CLASSES)), str("Clase homebrew: texto libre.")] };
  const subclass = (description: string) => ({ anyOf: [oneOfEnum(keys(SUBCLASSES)), str("Subclase homebrew: texto libre.")], description });
  const homebrew = "Solo para una clase homebrew; en una de la tabla se ignora.";
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://repo.local/rules/character.schema.json",
    title: "CharacterPayload",
    description: "Ficha compacta de un personaje. Solo elecciones y narrativa: nada que se pueda calcular.",
    ...obj({
      ...base(),
      name: str(),
      species: { anyOf: [oneOfEnum(keys(SPECIES)), str("Especie homebrew: texto libre.")] },
      bg: { anyOf: [oneOfEnum(keys(BACKGROUNDS)), str("Trasfondo homebrew: texto libre.")], description: "Trasfondo." },
      cls: {
        description: "Una clase (con `lvl` y `sub` en la raíz) o multiclase: la primera es la clase inicial.",
        anyOf: [classId, list(obj({
          id: classId, lvl: int(1, 20), sub: subclass("Subclase de esta clase."),
          hd: { type: "integer", enum: [...HIT_DICE], description: `Dado de golpe. ${homebrew}` },
          saves: { ...list(ability(), `Salvaciones de la clase (hasta 2). ${homebrew}`), maxItems: 2 },
          cast: ability(`Atributo de lanzamiento de conjuros. ${homebrew}`),
        }, ["id", "lvl"]))],
      },
      sub: subclass("Subclase, solo con una clase."),
      lvl: int(1, 20, "Nivel, solo con una clase."),
      weapons: list({
        anyOf: [
          oneOfEnum(keys(WEAPONS)),
          obj({ name: str(), dice: DICE, dmg: oneOfEnum(keys(DAMAGE_TYPES)), props: list(oneOfEnum(keys(WEAPON_PROPERTIES))) },
            ["name", "dice", "dmg"], "Arma fuera de tabla."),
          forgeRef("Arma de la Forja."),
        ],
      }),
      armor: { anyOf: [oneOfEnum(keys(ARMOR)), forgeRef("Armadura de la Forja.")] },
      shield: { type: "boolean" },
      tools: list(str()),
      langs: list(str()),
      // Texto, o una referencia con tipo a una tarjeta: `{ "herb": 3 }`, `{ "forge": 7 }`. Con el tipo, el equipo mezcla
      // tablas sin migrar personajes; un entero pelado no diría de qué tabla es.
      gear: list({ anyOf: [obj({ herb: { type: "integer", minimum: 1 } }, ["herb"], "Entrada del herbolario."), forgeRef("Objeto de la Forja."), str()] }),
      traits: list(trait, "Rasgos propios. Los de especie no: salen de la tabla."),
      feats: list({ anyOf: [{ type: "integer", minimum: 1, description: "Id de la base." }, obj({ name: str(), desc: str() }, ["name"], "Dote homebrew.")] }),
      spells: list({
        anyOf: [
          { type: "integer", minimum: 1, description: "Id de la base." },
          obj({
            name: str(), lvl: int(0, 9, "0 es truco."), time: str(), range: str(),
            conc: { type: "boolean" }, ritual: { type: "boolean" }, mat: { type: "boolean" }, notes: str(),
          }, ["name", "lvl"], "Conjuro homebrew."),
        ],
      }),
      gender: oneOfEnum(["male", "female", "nonbinary"], "Género, para el retrato."),
      scoring: oneOfEnum(ABILITY_METHODS, "Cómo se generaron las puntuaciones. Lo pone el sistema."),
      look: str("Aspecto."),
      portrait: str(
        "Descripción visual en inglés para el retrato, solo lo que se ve. Usa literalmente {gender}, {species} y {class} en vez de escribirlos.",
      ),
      story: str("Historia y personalidad, en Markdown. Con historia larga, un resumen."),
      chronicle: str("Historia completa, en Markdown (hoja 3). Solo con historia larga."),
      items: list(str(), "Objetos mágicos tirados en las tablas de tesoro (hoja 3)."),
      potions: list(str(), "Pociones tiradas en las tablas de tesoro (hoja 3)."),
      scrolls: list(str(), "Pergaminos tirados en las tablas de tesoro (hoja 3)."),
      align: oneOfEnum(keys(ALIGNMENTS)),
      coins: numbersBy(COINS, 1_000_000, "Monedas."),
    }, ["name", "species", "cls", "abilities"]),
  };
}

export function monsterPayloadSchema(): Schema {
  const save = obj({
    ability: ability("Atributo con el que salva el objetivo."),
    dc: int(1, 40, "Solo si la CD no es 8 + competencia + modificador."),
    from: ability("Atributo del monstruo del que sale la CD."),
    half: { type: "boolean", description: "Con éxito, mitad de daño." },
  }, ["ability"]);
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://repo.local/rules/monster.schema.json",
    title: "MonsterPayload",
    description: "Ficha compacta de un monstruo. Los números de ataque, daño promedio, CD y PG se calculan.",
    ...obj({
      ...base(),
      name: str(),
      size: oneOfEnum(keys(SIZES)),
      type: { anyOf: [oneOfEnum(keys(CREATURE_TYPES)), str("Tipo homebrew: texto libre.")] },
      tag: str("Etiqueta entre paréntesis después del tipo: \"Elfo\", \"cambiaformas\"."),
      align: oneOfEnum(keys(ALIGNMENTS)),
      cr: oneOfEnum(keys(CHALLENGE_RATINGS), "Valor de desafío."),
      ac: int(1, 30),
      ac_note: str(),
      hd: int(1, 99, "Cantidad de dados de golpe."),
      speed: numbersBy(keys(SPEEDS), 300, "Metros."),
      senses: numbersBy(keys(SENSES), 300, "Metros."),
      langs: list(str()),
      res: list(str()),
      imm: list(str()),
      vuln: list(str()),
      cond_imm: list(str()),
      traits: list(trait),
      actions: list(obj({
        name: str(), kind: oneOfEnum(["melee", "ranged"]), ability: ability("Atributo del ataque."),
        hit: int(-10, 30, "Solo si el bonificador no es modificador + competencia."),
        save, dice: DICE, dmg: oneOfEnum(keys(DAMAGE_TYPES)), reach: str(), desc: str(),
      }, ["name"])),
      reactions: list(trait),
      legendary: list(trait),
      desc: str(),
    }, ["name", "size", "type", "cr", "ac", "hd", "abilities"]),
  };
}
