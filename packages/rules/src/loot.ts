/**
 * Tesoro tirado en tablas de azar: objetos mágicos, pociones y pergaminos. Una sola fuente para el mock de la web y
 * para la API: `lootTablesJson()` se escribe en `apps/api/schemas/loot-tables.json` (`pnpm --filter @repo/rules schema`).
 *
 * Cada clase de tesoro tiene cinco tablas, de la A a la E: cuanto más lejos la letra, más raro. Se tira un d100:
 * de 1 a 90 sale un ítem de esa tabla; de 91 a 100 se tira en la siguiente (y puede encadenar). En la E, que es la
 * última, 91–100 se vuelve a tirar ahí mismo.
 *
 * Ítems de la SRD 5.2.1 y de la SRD 5.1 (las dos CC-BY-4.0): pociones de curación, de fuerza de gigante, de aliento de
 * fuego, de invulnerabilidad, de longevidad y de vitalidad, y el elixir de salud, son de la 5.1. Las tablas son propias
 * (no las del DMG). Los nombres en español y portugués son los de la Forja y el Herbolario (`apps/api/seeds/forge.json`
 * y `herbs.json`: en español, los oficiales de la SRD 5.1); los que no están ahí son traducción propia. Ver
 * `docs/ai/loot-tables.md`.
 */
import type { Locale, Localized } from "@repo/i18n";
import type { Rng } from "./dice";

const t = (es: string, en: string, pt: string): Localized => ({ es, en, pt });

export const LOOT_KINDS = ["item", "potion", "scroll"] as const;
export type LootKind = (typeof LOOT_KINDS)[number];

/** A común · B poco común · C rara · D muy rara · E legendaria (en objetos, A y B son poco comunes: ver arriba). */
export const LOOT_LETTERS = ["A", "B", "C", "D", "E"] as const;
export type LootLetter = (typeof LOOT_LETTERS)[number];

export const EQUIPMENT_LEVELS = ["basic", "intermediate", "full"] as const;
export type EquipmentLevel = (typeof EQUIPMENT_LEVELS)[number];

/** Con un d100 por encima de esto se tira en la tabla siguiente. */
export const ESCALATE_FROM = 91;
/** Lo que reparten los pesos de cada tabla: los números de 1 a 90. */
const TABLE_SPAN = ESCALATE_FROM - 1;

/** Un ítem de una tabla y los números del d100 que le tocan (ambos incluidos). */
export interface LootEntry { from: number; to: number; name: Localized }

/** Una línea de la receta: cuántas tiradas, de qué clase de tesoro y en qué tabla. */
export interface LootRoll { kind: LootKind; letter: LootLetter; count: number }

/** Lo tirado, ya escrito en un idioma y con los repetidos juntos («Poción de curación ×2»). */
export type Loot = Record<LootKind, string[]>;

/** Arma los rangos a partir de pesos que suman 90: `[peso, nombre]` en el orden de la tabla. */
function weighted(rows: readonly (readonly [number, Localized])[]): LootEntry[] {
  let next = 1;
  const entries = rows.map(([weight, name]) => {
    const entry = { from: next, to: next + weight - 1, name };
    next += weight;
    return entry;
  });
  if (next - 1 !== TABLE_SPAN) throw new Error(`Los pesos de una tabla de tesoro suman ${next - 1}, no ${TABLE_SPAN}.`);
  return entries;
}

/** Todos con el mismo peso (la cantidad tiene que dividir a 90). */
const even = (names: readonly Localized[]) => weighted(names.map((name) => [TABLE_SPAN / names.length, name] as const));

const POTIONS: Record<LootLetter, LootEntry[]> = {
  A: weighted([
    [70, t("Poción de curación", "Potion of Healing", "Poção de Cura")],
    [20, t("Poción de trepar", "Potion of Climbing", "Poção de Escalada")],
  ]),
  B: weighted([
    [25, t("Poción de curación mayor", "Potion of Greater Healing", "Poção de Cura Maior")],
    [10, t("Poción de resistencia", "Potion of Resistance", "Poção de Resistência")],
    [8, t("Poción de aliento de fuego", "Potion of Fire Breath", "Poção de Sopro de Fogo")],
    [8, t("Poción de fuerza de gigante de las colinas", "Potion of Hill Giant Strength", "Poção de Força de Gigante da Colina")],
    [8, t("Poción de respirar bajo el agua", "Potion of Water Breathing", "Poção de Respirar na Água")],
    [7, t("Poción de amistad animal", "Potion of Animal Friendship", "Poção de Amizade Animal")],
    [7, t("Poción de crecimiento", "Potion of Growth", "Poção de Crescimento")],
    [7, t("Aceite escurridizo", "Oil of Slipperiness", "Óleo Escorregadio")],
    [5, t("Filtro de amor", "Philter of Love", "Filtro do Amor")],
    [5, t("Poción de veneno", "Potion of Poison", "Poção de Veneno")],
  ]),
  C: weighted([
    [20, t("Poción de curación superior", "Potion of Superior Healing", "Poção de Cura Superior")],
    [9, t("Poción de heroísmo", "Potion of Heroism", "Poção de Heroísmo")],
    [9, t("Poción de invisibilidad", "Potion of Invisibility", "Poção de Invisibilidade")],
    [7, t("Poción de forma gaseosa", "Potion of Gaseous Form", "Poção de Forma Gasosa")],
    [7, t("Elixir de salud", "Elixir of Health", "Elixir de Saúde")],
    [6, t("Poción de clarividencia", "Potion of Clairvoyance", "Poção de Clarividência")],
    [6, t("Poción de encoger", "Potion of Diminution", "Poção de Diminuição")],
    [6, t("Poción de leer mentes", "Potion of Mind Reading", "Poção de Ler Mentes")],
    [5, t("Aceite de etereidad", "Oil of Etherealness", "Óleo de Etereidade")],
    [5, t("Poción de invulnerabilidad", "Potion of Invulnerability", "Poção de Invulnerabilidade")],
    [4, t("Poción de fuerza de gigante de escarcha", "Potion of Frost Giant Strength", "Poção de Força de Gigante do Gelo")],
    [3, t("Poción de fuerza de gigante de piedra", "Potion of Stone Giant Strength", "Poção de Força de Gigante da Pedra")],
    [3, t("Poción de fuerza de gigante de fuego", "Potion of Fire Giant Strength", "Poção de Força de Gigante do Fogo")],
  ]),
  D: weighted([
    [25, t("Poción de curación suprema", "Potion of Supreme Healing", "Poção de Cura Suprema")],
    [12, t("Poción de vuelo", "Potion of Flying", "Poção de Voo")],
    [12, t("Poción de velocidad", "Potion of Speed", "Poção de Velocidade")],
    [12, t("Poción de vitalidad", "Potion of Vitality", "Poção de Vitalidade")],
    [12, t("Aceite de afilado", "Oil of Sharpness", "Óleo de Afiação")],
    [10, t("Poción de fuerza de gigante de las nubes", "Potion of Cloud Giant Strength", "Poção de Força de Gigante das Nuvens")],
    [7, t("Poción de longevidad", "Potion of Longevity", "Poção de Longevidade")],
  ]),
  E: weighted([
    [90, t("Poción de fuerza de gigante de las tormentas", "Potion of Storm Giant Strength", "Poção de Força de Gigante da Tempestade")],
  ]),
};

/** Nombre de un pergamino: «Pergamino de conjuro: Bola de fuego (nivel 3)». */
function scroll(level: number, spell: Localized): Localized {
  const label = {
    es: level === 0 ? "truco" : `nivel ${level}`,
    en: level === 0 ? "cantrip" : `level ${level}`,
    pt: level === 0 ? "truque" : `nível ${level}`,
  };
  return {
    es: `Pergamino de conjuro: ${spell.es} (${label.es})`,
    en: `Spell Scroll: ${spell.en} (${label.en})`,
    pt: `Pergaminho de Magia: ${spell.pt} (${label.pt})`,
  };
}

/** Por nivel de conjuro, como la rareza del pergamino: A trucos y 1 · B 2–3 · C 4–5 · D 6–8 · E 9. */
const SCROLLS: Record<LootLetter, LootEntry[]> = {
  A: even([
    scroll(0, t("Descarga de fuego", "Fire Bolt", "Raio de Fogo")),
    scroll(0, t("Luz", "Light", "Luz")),
    scroll(0, t("Orientación", "Guidance", "Orientação")),
    scroll(0, t("Mano de mago", "Mage Hand", "Mão Mágica")),
    scroll(1, t("Proyectil mágico", "Magic Missile", "Mísseis Mágicos")),
    scroll(1, t("Curar heridas", "Cure Wounds", "Curar Ferimentos")),
    scroll(1, t("Palabra de curación", "Healing Word", "Palavra Curativa")),
    scroll(1, t("Detectar magia", "Detect Magic", "Detectar Magia")),
    scroll(1, t("Escudo", "Shield", "Escudo Arcano")),
    scroll(1, t("Bendición", "Bless", "Bênção")),
  ]),
  B: even([
    scroll(2, t("Paso brumoso", "Misty Step", "Passo Nebuloso")),
    scroll(2, t("Arma espiritual", "Spiritual Weapon", "Arma Espiritual")),
    scroll(2, t("Pasar sin rastro", "Pass without Trace", "Passos sem Pegadas")),
    scroll(2, t("Invisibilidad", "Invisibility", "Invisibilidade")),
    scroll(2, t("Restablecimiento menor", "Lesser Restoration", "Restauração Menor")),
    scroll(2, t("Inmovilizar persona", "Hold Person", "Imobilizar Pessoa")),
    scroll(3, t("Bola de fuego", "Fireball", "Bola de Fogo")),
    scroll(3, t("Revivir", "Revivify", "Revivificar")),
    scroll(3, t("Espíritus guardianes", "Spirit Guardians", "Guardiões Espirituais")),
    scroll(3, t("Contraconjuro", "Counterspell", "Contramágica")),
  ]),
  C: even([
    scroll(4, t("Puerta dimensional", "Dimension Door", "Porta Dimensional")),
    scroll(4, t("Invisibilidad mayor", "Greater Invisibility", "Invisibilidade Maior")),
    scroll(4, t("Polimorfar", "Polymorph", "Metamorfose")),
    scroll(4, t("Destierro", "Banishment", "Banimento")),
    scroll(4, t("Tormenta de hielo", "Ice Storm", "Tempestade de Gelo")),
    scroll(5, t("Cono de frío", "Cone of Cold", "Cone de Frio")),
    scroll(5, t("Revivir a los muertos", "Raise Dead", "Reviver os Mortos")),
    scroll(5, t("Muro de fuerza", "Wall of Force", "Muralha de Força")),
    scroll(5, t("Restablecimiento mayor", "Greater Restoration", "Restauração Maior")),
    scroll(5, t("Círculo de teletransporte", "Teleportation Circle", "Círculo de Teletransporte")),
  ]),
  D: even([
    scroll(6, t("Relámpago en cadena", "Chain Lightning", "Relâmpago em Cadeia")),
    scroll(6, t("Curar", "Heal", "Cura Completa")),
    scroll(6, t("Desintegrar", "Disintegrate", "Desintegrar")),
    scroll(6, t("Visión verdadera", "True Seeing", "Visão da Verdade")),
    scroll(7, t("Teletransporte", "Teleport", "Teletransporte")),
    scroll(7, t("Resurrección", "Resurrection", "Ressurreição")),
    scroll(7, t("Desplazamiento entre planos", "Plane Shift", "Viagem Planar")),
    scroll(7, t("Dedo de la muerte", "Finger of Death", "Dedo da Morte")),
    scroll(8, t("Explosión solar", "Sunburst", "Explosão Solar")),
    scroll(8, t("Dominar monstruo", "Dominate Monster", "Dominar Monstro")),
  ]),
  E: even([
    scroll(9, t("Deseo", "Wish", "Desejo")),
    scroll(9, t("Lluvia de meteoritos", "Meteor Swarm", "Chuva de Meteoros")),
    scroll(9, t("Resurrección verdadera", "True Resurrection", "Ressurreição Verdadeira")),
    scroll(9, t("Detener el tiempo", "Time Stop", "Parar o Tempo")),
    scroll(9, t("Palabra de poder: matar", "Power Word Kill", "Palavra de Poder: Matar")),
    scroll(9, t("Presciencia", "Foresight", "Presciência")),
  ]),
};

/**
 * Objetos mágicos (sin pociones ni pergaminos). La SRD no trae objetos comunes que no sean pociones, así que la A son
 * objetos de utilidad poco comunes y la B, poco comunes de combate y protección. De la C en adelante, por rareza.
 */
const ITEMS: Record<LootLetter, LootEntry[]> = {
  A: even([
    t("Bolsa de contención", "Bag of Holding", "Bolsa Gulosa"),
    t("Cuerda de escalada", "Rope of Climbing", "Corda de Escalada"),
    t("Anteojos de la noche", "Goggles of Night", "Óculos da Noite"),
    t("Vara inamovible", "Immovable Rod", "Bastão Imóvel"),
    t("Sombrero de disfraz", "Hat of Disguise", "Chapéu do Disfarce"),
    t("Decantador de agua interminable", "Decanter of Endless Water", "Garrafa de Água Infinita"),
    t("Yelmo de entender idiomas", "Helm of Comprehending Languages", "Elmo de Compreender Idiomas"),
    t("Linterna de revelación", "Lantern of Revealing", "Lanterna da Revelação"),
    t("Varita de detección mágica", "Wand of Magic Detection", "Varinha de Detecção de Magia"),
    t("Botas élficas", "Boots of Elvenkind", "Botas Élficas"),
    t("Capa élfica", "Cloak of Elvenkind", "Manto Élfico"),
    t("Guantes de natación y escalada", "Gloves of Swimming and Climbing", "Luvas de Natação e Escalada"),
    t("Túnica de objetos útiles", "Robe of Useful Items", "Manto de Itens Úteis"),
    t("Babuchas de trepar cual arácnido", "Slippers of Spider Climbing", "Sapatilhas de Escalada Aranha"),
    t("Anteojos de visión minuciosa", "Eyes of Minute Seeing", "Olhos de Visão Minuciosa"),
  ]),
  B: even([
    t("Arma +1 (a elección)", "+1 Weapon (your choice)", "Arma +1 (à escolha)"),
    t("Escudo +1", "+1 Shield", "Escudo +1"),
    t("Munición +1 (10)", "+1 Ammunition (10)", "Munição +1 (10)"),
    t("Capa de protección", "Cloak of Protection", "Manto de Proteção"),
    t("Brazales de arquería", "Bracers of Archery", "Braçadeiras de Arquearia"),
    t("Guanteletes de fuerza de ogro", "Gauntlets of Ogre Power", "Manoplas do Poder do Ogro"),
    t("Diadema de intelecto", "Headband of Intellect", "Tiara do Intelecto"),
    t("Varita de proyectiles mágicos", "Wand of Magic Missiles", "Varinha de Mísseis Mágicos"),
    t("Varita del mago de guerra +1", "Wand of the War Mage +1", "Varinha do Mago de Guerra +1"),
    t("Perla de poder", "Pearl of Power", "Pérola do Poder"),
    t("Talismán de cerrar heridas", "Periapt of Wound Closure", "Periapto de Fechar Ferimentos"),
    t("Piedra de la buena fortuna", "Stone of Good Luck", "Pedra da Sorte"),
    t("Botas aladas", "Winged Boots", "Botas Aladas"),
    t("Armadura de mithral (a elección)", "Mithral Armor (your choice)", "Armadura de Mithral (à escolha)"),
    t("Jabalina del relámpago", "Javelin of Lightning", "Azagaia do Relâmpago"),
  ]),
  C: even([
    t("Arma +2 (a elección)", "+2 Weapon (your choice)", "Arma +2 (à escolha)"),
    t("Armadura +1 (a elección)", "+1 Armor (your choice)", "Armadura +1 (à escolha)"),
    t("Anillo de protección", "Ring of Protection", "Anel de Proteção"),
    t("Capa de desplazamiento", "Cloak of Displacement", "Manto do Deslocamento"),
    t("Lengua de fuego (a elección)", "Flame Tongue (your choice)", "Língua Flamejante (à escolha)"),
    t("Botas de velocidad", "Boots of Speed", "Botas da Velocidade"),
    t("Brazales de defensa", "Bracers of Defense", "Braçadeiras de Defesa"),
    t("Amuleto de salud", "Amulet of Health", "Amuleto da Saúde"),
    t("Anillo de almacenamiento de conjuros", "Ring of Spell Storing", "Anel de Armazenar Magias"),
    t("Varita de bolas de fuego", "Wand of Fireballs", "Varinha de Bolas de Fogo"),
    t("Bastón de curación", "Staff of Healing", "Cajado da Cura"),
    t("Collar de bolas de fuego", "Necklace of Fireballs", "Colar de Bolas de Fogo"),
    t("Anillo de evasión", "Ring of Evasion", "Anel da Evasão"),
    t("Maza castigadora", "Mace of Smiting", "Maça da Destruição"),
    t("Cinturón enano", "Belt of Dwarvenkind", "Cinto do Anão"),
  ]),
  D: even([
    t("Arma +3 (a elección)", "+3 Weapon (your choice)", "Arma +3 (à escolha)"),
    t("Armadura +2 (a elección)", "+2 Armor (your choice)", "Armadura +2 (à escolha)"),
    t("Escudo animado", "Animated Shield", "Escudo Animado"),
    t("Bastón de poder", "Staff of Power", "Cajado do Poder"),
    t("Hierro de escarcha", "Frost Brand", "Marca Gélida"),
    t("Espada danzarina (a elección)", "Dancing Sword (your choice)", "Espada Dançante (à escolha)"),
    t("Anillo de regeneración", "Ring of Regeneration", "Anel da Regeneração"),
    t("Alfombra voladora", "Carpet of Flying", "Tapete Voador"),
    t("Manual de la salud corporal", "Manual of Bodily Health", "Manual da Saúde Corporal"),
    t("Tomo de pensamiento claro", "Tome of Clear Thought", "Tomo do Pensamento Claro"),
    t("Túnica de las estrellas", "Robe of Stars", "Manto das Estrelas"),
    t("Cinturón de fuerza de gigante de fuego", "Belt of Fire Giant Strength", "Cinto de Força de Gigante do Fogo"),
    t("Vara de la absorción", "Rod of Absorption", "Bastão da Absorção"),
    t("Varita de polimorfar", "Wand of Polymorph", "Varinha da Metamorfose"),
    t("Martillo arrojadizo enano", "Dwarven Thrower", "Martelo Arremessador Anão"),
  ]),
  E: even([
    t("Vengadora sagrada", "Holy Avenger", "Vingador Sagrado"),
    t("Espada vorpal (a elección)", "Vorpal Sword (your choice)", "Espada Vorpal (à escolha)"),
    t("Filo de la fortuna", "Luck Blade", "Lâmina da Sorte"),
    t("Defensora", "Defender", "Defensora"),
    t("Martillo de rayos", "Hammer of Thunderbolts", "Martelo dos Trovões"),
    t("Anillo de invisibilidad", "Ring of Invisibility", "Anel da Invisibilidade"),
    t("Anillo de retorno de conjuros", "Ring of Spell Turning", "Anel de Refletir Magia"),
    t("Bastón de los magos", "Staff of the Magi", "Cajado dos Magos"),
    t("Túnica del archimago", "Robe of the Archmagi", "Manto do Arquimago"),
    t("Armadura de invulnerabilidad", "Armor of Invulnerability", "Armadura da Invulnerabilidade"),
    t("Cinturón de fuerza de gigante de las tormentas", "Belt of Storm Giant Strength", "Cinto de Força de Gigante da Tempestade"),
    t("Cetro de poder señorial", "Rod of Lordly Might", "Bastão do Poder Senhorial"),
    t("Portal cúbico", "Cubic Gate", "Portal Cúbico"),
    t("Escarabajo protector", "Scarab of Protection", "Escaravelho de Proteção"),
    t("Talismán de la esfera", "Talisman of the Sphere", "Talismã da Esfera"),
  ]),
};

export const LOOT_TABLES: Record<LootKind, Record<LootLetter, LootEntry[]>> = { item: ITEMS, potion: POTIONS, scroll: SCROLLS };

/** Atajo para escribir la receta: `r("item", "A", 2)` = 2 objetos de la tabla A. */
const r = (kind: LootKind, letter: LootLetter, count: number): LootRoll => ({ kind, letter, count });

/**
 * Qué se tira según el nivel de equipo y el nivel del personaje. Cada franja vale hasta `maxLevel` incluido. Los
 * civiles usan la misma tabla con su nivel.
 */
export const LOOT_RECIPES: Record<EquipmentLevel, { maxLevel: number; rolls: LootRoll[] }[]> = {
  basic: [
    { maxLevel: 4, rolls: [] },
    { maxLevel: 10, rolls: [r("potion", "A", 1)] },
    { maxLevel: 16, rolls: [r("potion", "B", 1)] },
    { maxLevel: 20, rolls: [r("potion", "C", 1)] },
  ],
  intermediate: [
    { maxLevel: 4, rolls: [r("item", "A", 1), r("potion", "A", 2), r("scroll", "A", 1)] },
    { maxLevel: 10, rolls: [r("item", "B", 1), r("potion", "B", 2), r("scroll", "B", 1)] },
    { maxLevel: 16, rolls: [r("item", "C", 1), r("potion", "C", 2), r("scroll", "C", 1)] },
    { maxLevel: 20, rolls: [r("item", "D", 1), r("potion", "D", 2), r("scroll", "D", 1)] },
  ],
  full: [
    { maxLevel: 4, rolls: [r("item", "A", 2), r("item", "B", 1), r("potion", "A", 3), r("potion", "B", 1), r("scroll", "A", 2)] },
    { maxLevel: 10, rolls: [r("item", "B", 2), r("item", "C", 1), r("potion", "B", 3), r("potion", "C", 1), r("scroll", "B", 2)] },
    { maxLevel: 16, rolls: [r("item", "C", 2), r("item", "D", 1), r("potion", "C", 3), r("potion", "D", 1), r("scroll", "C", 2)] },
    { maxLevel: 20, rolls: [r("item", "D", 2), r("item", "E", 1), r("potion", "D", 3), r("potion", "E", 1), r("scroll", "D", 2)] },
  ],
};

/** La receta para un nivel de equipo y un nivel de personaje (fuera de 1–20 se acota). */
export function lootRecipe(equipment: EquipmentLevel, level: number): LootRoll[] {
  const bands = LOOT_RECIPES[equipment];
  const clamped = Math.min(Math.max(Math.round(level) || 1, 1), 20);
  return (bands.find((band) => clamped <= band.maxLevel) ?? bands[bands.length - 1]!).rolls;
}

/** Un d100 en la tabla `letter` de `kind`: 91–100 pasa a la siguiente (en la E, se vuelve a tirar en la E). */
export function rollLootEntry(kind: LootKind, letter: LootLetter, rng: Rng): LootEntry {
  let index = LOOT_LETTERS.indexOf(letter);
  for (;;) {
    const roll = 1 + Math.floor(rng() * 100);
    if (roll < ESCALATE_FROM) return LOOT_TABLES[kind][LOOT_LETTERS[index]!].find((e) => roll >= e.from && roll <= e.to)!;
    index = Math.min(index + 1, LOOT_LETTERS.length - 1);
  }
}

/** Tira toda la receta y escribe el resultado en `locale`. Los repetidos van juntos, en el orden en que salieron. */
export function rollLoot(recipe: readonly LootRoll[], rng: Rng, locale: Locale): Loot {
  const counts: Record<LootKind, Map<LootEntry, number>> = { item: new Map(), potion: new Map(), scroll: new Map() };
  for (const { kind, letter, count } of recipe) {
    for (let i = 0; i < count; i++) {
      const entry = rollLootEntry(kind, letter, rng);
      counts[kind].set(entry, (counts[kind].get(entry) ?? 0) + 1);
    }
  }
  const write = (kind: LootKind) => [...counts[kind]].map(([entry, n]) => (n > 1 ? `${entry.name[locale]} ×${n}` : entry.name[locale]));
  return { item: write("item"), potion: write("potion"), scroll: write("scroll") };
}

/** Lo que lee Python (`apps/api/agents/loot.py`): las tablas con sus rangos y la receta. */
export function lootTablesJson() {
  return {
    description: "Tablas de tesoro generadas desde packages/rules/src/loot.ts. No editar a mano.",
    letters: [...LOOT_LETTERS],
    escalateFrom: ESCALATE_FROM,
    tables: LOOT_TABLES,
    recipes: LOOT_RECIPES,
  };
}
