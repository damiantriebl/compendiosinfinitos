import type { Locale, Localized } from "@repo/i18n";

/** Texto en los tres idiomas: español, inglés (SRD 5.2) y portugués (terminología oficial de Brasil). */
const t = (es: string, en: string, pt: string): Localized => ({ es, en, pt });

/** El mismo texto en los tres idiomas (homebrew, nombres propios). */
export const sameInAllLocales = (text: string): Localized => ({ es: text, en: text, pt: text });

/** Género gramatical en los idiomas que lo tienen (español y portugués). */
export type GrammaticalGender = "m" | "f";
/** La forma femenina de un adjetivo en los idiomas que tienen género: «Diminuta», «Miúda». */
export type Feminine = { readonly es: string; readonly pt: string };
const fem = (es: string, pt: string): Feminine => ({ es, pt });
/** Género de un sustantivo en español y en portugués («Fada» es femenino y «Feérico», masculino). */
const gender = (es: GrammaticalGender, pt: GrammaticalGender) => ({ es, pt }) as const;

/** El nombre en el idioma pedido; en español y portugués, la forma femenina si el género es femenino. */
export function inGender(entry: { readonly name: Localized; readonly feminine: Feminine }, g: GrammaticalGender, locale: Locale): string {
  return g === "f" && locale !== "en" ? entry.feminine[locale] : entry.name[locale];
}

export const ABILITIES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"] as const;
export type Ability = (typeof ABILITIES)[number];

/** Nombre y abreviatura por idioma (lo que se muestra y lo que acepta la normalización). */
export const ABILITY_INFO: Record<Ability, { name: Localized; abbr: Localized }> = {
  STR: { name: t("Fuerza", "Strength", "Força"), abbr: t("FUE", "STR", "FOR") },
  DEX: { name: t("Destreza", "Dexterity", "Destreza"), abbr: t("DES", "DEX", "DES") },
  CON: { name: t("Constitución", "Constitution", "Constituição"), abbr: t("CON", "CON", "CON") },
  INT: { name: t("Inteligencia", "Intelligence", "Inteligência"), abbr: t("INT", "INT", "INT") },
  WIS: { name: t("Sabiduría", "Wisdom", "Sabedoria"), abbr: t("SAB", "WIS", "SAB") },
  CHA: { name: t("Carisma", "Charisma", "Carisma"), abbr: t("CAR", "CHA", "CAR") },
};

/** Pericias con acrónimo de 3 letras. En la hoja: `${ability.toLowerCase()}.${key}`. */
export const SKILLS = {
  ATH: { name: t("Atletismo", "Athletics", "Atletismo"), ability: "STR", key: "athletics" },
  ACR: { name: t("Acrobacias", "Acrobatics", "Acrobacia"), ability: "DEX", key: "acrobatics" },
  SLE: { name: t("Juego de manos", "Sleight of Hand", "Prestidigitação"), ability: "DEX", key: "sleight_of_hand" },
  STE: { name: t("Sigilo", "Stealth", "Furtividade"), ability: "DEX", key: "stealth" },
  ARC: { name: t("Conocimiento arcano", "Arcana", "Arcanismo"), ability: "INT", key: "arcana" },
  HIS: { name: t("Historia", "History", "História"), ability: "INT", key: "history" },
  INV: { name: t("Investigación", "Investigation", "Investigação"), ability: "INT", key: "investigation" },
  NAT: { name: t("Naturaleza", "Nature", "Natureza"), ability: "INT", key: "nature" },
  REL: { name: t("Religión", "Religion", "Religião"), ability: "INT", key: "religion" },
  MED: { name: t("Medicina", "Medicine", "Medicina"), ability: "WIS", key: "medicine" },
  PER: { name: t("Percepción", "Perception", "Percepção"), ability: "WIS", key: "perception" },
  INS: { name: t("Perspicacia", "Insight", "Intuição"), ability: "WIS", key: "insight" },
  SUR: { name: t("Supervivencia", "Survival", "Sobrevivência"), ability: "WIS", key: "survival" },
  ANI: { name: t("Trato con animales", "Animal Handling", "Lidar com Animais"), ability: "WIS", key: "animal_handling" },
  DEC: { name: t("Engaño", "Deception", "Enganação"), ability: "CHA", key: "deception" },
  PRF: { name: t("Interpretación", "Performance", "Atuação"), ability: "CHA", key: "performance" },
  ITM: { name: t("Intimidación", "Intimidation", "Intimidação"), ability: "CHA", key: "intimidation" },
  PRS: { name: t("Persuasión", "Persuasion", "Persuasão"), ability: "CHA", key: "persuasion" },
} as const satisfies Record<string, { name: Localized; ability: Ability; key: string }>;
export type Skill = keyof typeof SKILLS;
export const SKILL_LIST = Object.keys(SKILLS) as Skill[];

/**
 * Alineamientos. `feminine` es la forma que concuerda con un tipo de criatura femenino en la línea del bloque
 * («Aberración grande, legal malvada»); la hoja de personaje usa siempre `name`.
 */
export const ALIGNMENTS = {
  LG: { name: t("Legal bueno", "Lawful Good", "Leal e Bom"), feminine: fem("Legal buena", "Leal e Boa") },
  NG: { name: t("Neutral bueno", "Neutral Good", "Neutro e Bom"), feminine: fem("Neutral buena", "Neutra e Boa") },
  CG: { name: t("Caótico bueno", "Chaotic Good", "Caótico e Bom"), feminine: fem("Caótica buena", "Caótica e Boa") },
  LN: { name: t("Legal neutral", "Lawful Neutral", "Leal e Neutro"), feminine: fem("Legal neutral", "Leal e Neutra") },
  N: { name: t("Neutral", "Neutral", "Neutro"), feminine: fem("Neutral", "Neutra") },
  CN: { name: t("Caótico neutral", "Chaotic Neutral", "Caótico e Neutro"), feminine: fem("Caótica neutral", "Caótica e Neutra") },
  LE: { name: t("Legal malvado", "Lawful Evil", "Leal e Mau"), feminine: fem("Legal malvada", "Leal e Má") },
  NE: { name: t("Neutral malvado", "Neutral Evil", "Neutro e Mau"), feminine: fem("Neutral malvada", "Neutra e Má") },
  CE: { name: t("Caótico malvado", "Chaotic Evil", "Caótico e Mau"), feminine: fem("Caótica malvada", "Caótica e Má") },
  U: { name: t("Sin alineamiento", "Unaligned", "Sem tendência"), feminine: fem("Sin alineamiento", "Sem tendência") },
} as const satisfies Record<string, { name: Localized; feminine: Feminine }>;
export type Alignment = keyof typeof ALIGNMENTS;

/**
 * Tamaño → nombre, forma femenina (para la línea del bloque: «Bestia diminuta»), abreviatura de la hoja por idioma
 * y dado de golpe de las criaturas de ese tamaño. En inglés la abreviatura coincide con el id.
 */
export const SIZES = {
  T: { name: t("Diminuto", "Tiny", "Miúdo"), feminine: fem("Diminuta", "Miúda"), abbr: t("D", "T", "Mi"), hitDie: 4 },
  S: { name: t("Pequeño", "Small", "Pequeno"), feminine: fem("Pequeña", "Pequena"), abbr: t("P", "S", "P"), hitDie: 6 },
  M: { name: t("Mediano", "Medium", "Médio"), feminine: fem("Mediana", "Média"), abbr: t("M", "M", "M"), hitDie: 8 },
  L: { name: t("Grande", "Large", "Grande"), feminine: fem("Grande", "Grande"), abbr: t("G", "L", "G"), hitDie: 10 },
  H: { name: t("Enorme", "Huge", "Enorme"), feminine: fem("Enorme", "Enorme"), abbr: t("E", "H", "E"), hitDie: 12 },
  G: { name: t("Gargantuesco", "Gargantuan", "Imenso"), feminine: fem("Gargantuesca", "Imensa"), abbr: t("Ga", "G", "Im"), hitDie: 20 },
} as const satisfies Record<string, { name: Localized; feminine: Feminine; abbr: Localized; hitDie: number }>;
export type Size = keyof typeof SIZES;

export const DAMAGE_TYPES = {
  bludgeoning: { name: t("contundente", "Bludgeoning", "contundente") },
  slashing: { name: t("cortante", "Slashing", "cortante") },
  piercing: { name: t("perforante", "Piercing", "perfurante") },
  acid: { name: t("ácido", "Acid", "ácido") },
  cold: { name: t("frío", "Cold", "frio") },
  fire: { name: t("fuego", "Fire", "fogo") },
  force: { name: t("fuerza", "Force", "energia") },
  necrotic: { name: t("necrótico", "Necrotic", "necrótico") },
  psychic: { name: t("psíquico", "Psychic", "psíquico") },
  radiant: { name: t("radiante", "Radiant", "radiante") },
  lightning: { name: t("relámpago", "Lightning", "elétrico") },
  thunder: { name: t("trueno", "Thunder", "trovejante") },
  poison: { name: t("veneno", "Poison", "veneno") },
} as const satisfies Record<string, { name: Localized }>;
export type DamageType = keyof typeof DAMAGE_TYPES;

/**
 * Propiedades de arma, con los nombres del glosario. `ranged` no es de la SRD: marca un arma a distancia (ataca con
 * DES); en la Forja lo dice la sección (`simple_ranged`, `martial_ranged`).
 */
export const WEAPON_PROPERTIES = {
  finesse: { name: t("sutil", "Finesse", "acuidade") },
  light: { name: t("ligera", "Light", "leve") },
  thrown: { name: t("arrojadiza", "Thrown", "arremesso") },
  versatile: { name: t("versátil", "Versatile", "versátil") },
  two_handed: { name: t("a dos manos", "Two-Handed", "duas mãos") },
  ranged: { name: t("distancia", "Ranged", "distância") },
  reach: { name: t("gran alcance", "Reach", "alcance") },
  heavy: { name: t("pesada", "Heavy", "pesada") },
  ammunition: { name: t("munición", "Ammunition", "munição") },
  loading: { name: t("recarga", "Loading", "recarga") },
} as const satisfies Record<string, { name: Localized }>;
export type WeaponProperty = keyof typeof WEAPON_PROPERTIES;

/** Categorías de arma, como se escriben en el campo «Armas» de la hoja. */
export const WEAPON_CATEGORIES = {
  simple: { name: t("Sencillas", "Simple", "Simples") },
  martial: { name: t("Marciales", "Martial", "Marciais") },
} as const satisfies Record<string, { name: Localized }>;
export type WeaponCategory = keyof typeof WEAPON_CATEGORIES;

export interface WeaponData {
  name: Localized;
  category: WeaponCategory;
  die: string;
  damageType: DamageType;
  properties: readonly WeaponProperty[];
}

const w = (name: Localized, category: WeaponCategory, die: string, damageType: DamageType, ...properties: WeaponProperty[]): WeaponData =>
  ({ name, category, die, damageType, properties });

/**
 * Armas del reglamento 2024 (subconjunto). Lo que no esté acá viaja como arma propia o como arma de la Forja.
 * Los nombres son los del glosario (`docs/glossary.md`): en español, los oficiales de la SRD 5.1.
 */
export const WEAPONS = {
  quarterstaff: w(t("Bastón", "Quarterstaff", "Bordão"), "simple", "1d6", "bludgeoning", "versatile"),
  dagger: w(t("Daga", "Dagger", "Adaga"), "simple", "1d4", "piercing", "finesse", "light", "thrown"),
  club: w(t("Garrote", "Club", "Clava"), "simple", "1d4", "bludgeoning", "light"),
  greatclub: w(t("Garrote grande", "Greatclub", "Clava Grande"), "simple", "1d8", "bludgeoning", "two_handed"),
  handaxe: w(t("Hacha de mano", "Handaxe", "Machadinha"), "simple", "1d6", "slashing", "light", "thrown"),
  sickle: w(t("Hoz", "Sickle", "Foice Curta"), "simple", "1d4", "slashing", "light"),
  javelin: w(t("Jabalina", "Javelin", "Azagaia"), "simple", "1d6", "piercing", "thrown"),
  spear: w(t("Lanza", "Spear", "Lança"), "simple", "1d6", "piercing", "thrown", "versatile"),
  light_hammer: w(t("Martillo ligero", "Light Hammer", "Martelo Leve"), "simple", "1d4", "bludgeoning", "light", "thrown"),
  mace: w(t("Maza", "Mace", "Maça"), "simple", "1d6", "bludgeoning"),
  shortbow: w(t("Arco corto", "Shortbow", "Arco Curto"), "simple", "1d6", "piercing", "ranged", "two_handed"),
  light_crossbow: w(t("Ballesta ligera", "Light Crossbow", "Besta Leve"), "simple", "1d8", "piercing", "ranged", "two_handed"),
  dart: w(t("Dardo", "Dart", "Dardo"), "simple", "1d4", "piercing", "finesse", "thrown"),
  sling: w(t("Honda", "Sling", "Funda"), "simple", "1d4", "bludgeoning", "ranged"),
  halberd: w(t("Alabarda", "Halberd", "Alabarda"), "martial", "1d10", "slashing", "heavy", "reach", "two_handed"),
  longbow: w(t("Arco largo", "Longbow", "Arco Longo"), "martial", "1d8", "piercing", "ranged", "heavy", "two_handed"),
  scimitar: w(t("Cimitarra", "Scimitar", "Cimitarra"), "martial", "1d6", "slashing", "finesse", "light"),
  shortsword: w(t("Espada corta", "Shortsword", "Espada Curta"), "martial", "1d6", "piercing", "finesse", "light"),
  longsword: w(t("Espada larga", "Longsword", "Espada Longa"), "martial", "1d8", "slashing", "versatile"),
  rapier: w(t("Estoque", "Rapier", "Rapieira"), "martial", "1d8", "piercing", "finesse"),
  greataxe: w(t("Hacha a dos manos", "Greataxe", "Machado Grande"), "martial", "1d12", "slashing", "heavy", "two_handed"),
  battleaxe: w(t("Hacha de guerra", "Battleaxe", "Machado de Batalha"), "martial", "1d8", "slashing", "versatile"),
  whip: w(t("Látigo", "Whip", "Chicote"), "martial", "1d4", "slashing", "finesse", "reach"),
  greatsword: w(t("Espadón", "Greatsword", "Espada Grande"), "martial", "2d6", "slashing", "heavy", "two_handed"),
  flail: w(t("Mangual", "Flail", "Mangual"), "martial", "1d8", "bludgeoning"),
  warhammer: w(t("Martillo de guerra", "Warhammer", "Martelo de Guerra"), "martial", "1d8", "bludgeoning", "versatile"),
} as const satisfies Record<string, WeaponData>;
export type WeaponId = keyof typeof WEAPONS;

export type ArmorType = "light" | "medium" | "heavy";
export const ARMOR_TYPES: readonly ArmorType[] = ["light", "medium", "heavy"];
/** Armaduras de la SRD sin el escudo, con los nombres del glosario. */
export const ARMOR = {
  padded: { name: t("Armadura acolchada", "Padded Armor", "Armadura Acolchoada"), type: "light", ac: 11 },
  leather: { name: t("Armadura de cuero", "Leather Armor", "Armadura de Couro"), type: "light", ac: 11 },
  studded_leather: { name: t("Armadura de cuero tachonado", "Studded Leather Armor", "Armadura de Couro Batido"), type: "light", ac: 12 },
  hide: { name: t("Armadura de pieles", "Hide Armor", "Gibão de Peles"), type: "medium", ac: 12 },
  chain_shirt: { name: t("Camisa de malla", "Chain Shirt", "Camisão de Malha"), type: "medium", ac: 13 },
  scale_mail: { name: t("Cota de escamas", "Scale Mail", "Brunea"), type: "medium", ac: 14 },
  breastplate: { name: t("Coraza", "Breastplate", "Peitoral"), type: "medium", ac: 14 },
  half_plate: { name: t("Media armadura", "Half Plate Armor", "Meia-Armadura"), type: "medium", ac: 15 },
  ring_mail: { name: t("Cota guarnecida", "Ring Mail", "Cota de Anéis"), type: "heavy", ac: 14 },
  chain_mail: { name: t("Cota de malla", "Chain Mail", "Cota de Malha"), type: "heavy", ac: 16 },
  splint: { name: t("Armadura de bandas", "Splint Armor", "Cota de Talas"), type: "heavy", ac: 17 },
  plate: { name: t("Armadura de placas", "Plate Armor", "Armadura de Placas"), type: "heavy", ac: 18 },
} as const satisfies Record<string, { name: Localized; type: ArmorType; ac: number }>;
export type ArmorId = keyof typeof ARMOR;

export interface ClassData {
  name: Localized;
  hitDie: number;
  saves: readonly Ability[];
  weapons: readonly WeaponCategory[];
  /** Marciales permitidas si tienen alguna de estas propiedades (Monje, Pícaro). */
  martialIf?: readonly WeaponProperty[];
  armor: readonly ArmorType[];
  shields: boolean;
  /** Atributo de lanzamiento de conjuros. */
  spellcasting?: Ability;
  /** Defensa sin armadura: 10 + DEX + este atributo (Bárbaro, Monje). */
  unarmoredDefense?: Ability;
  /** Orden en que la tool reparte las tiradas: la más alta al primero. */
  priority: readonly Ability[];
  /** Lo que aporta al sumarse como clase adicional (tabla de multiclase 2024). Sin esto, no aporta nada. */
  multiclass?: { armor?: readonly ArmorType[]; shields?: boolean; weapons?: readonly WeaponCategory[] };
}

const ALL_ARMOR: readonly ArmorType[] = ["light", "medium", "heavy"];
export const CLASSES = {
  barbarian: { name: t("Bárbaro", "Barbarian", "Bárbaro"), hitDie: 12, saves: ["STR", "CON"], weapons: ["simple", "martial"], armor: ["light", "medium"], shields: true, unarmoredDefense: "CON", priority: ["STR", "CON", "DEX", "WIS", "CHA", "INT"], multiclass: { shields: true, weapons: ["martial"] } },
  bard: { name: t("Bardo", "Bard", "Bardo"), hitDie: 8, saves: ["DEX", "CHA"], weapons: ["simple"], armor: ["light"], shields: false, spellcasting: "CHA", priority: ["CHA", "DEX", "CON", "WIS", "INT", "STR"], multiclass: { armor: ["light"] } },
  warlock: { name: t("Brujo", "Warlock", "Bruxo"), hitDie: 8, saves: ["WIS", "CHA"], weapons: ["simple"], armor: ["light"], shields: false, spellcasting: "CHA", priority: ["CHA", "CON", "DEX", "WIS", "INT", "STR"], multiclass: { armor: ["light"] } },
  cleric: { name: t("Clérigo", "Cleric", "Clérigo"), hitDie: 8, saves: ["WIS", "CHA"], weapons: ["simple"], armor: ["light", "medium"], shields: true, spellcasting: "WIS", priority: ["WIS", "CON", "STR", "CHA", "DEX", "INT"], multiclass: { armor: ["light", "medium"], shields: true } },
  druid: { name: t("Druida", "Druid", "Druida"), hitDie: 8, saves: ["INT", "WIS"], weapons: ["simple"], armor: ["light"], shields: true, spellcasting: "WIS", priority: ["WIS", "CON", "DEX", "INT", "CHA", "STR"], multiclass: { armor: ["light"], shields: true } },
  ranger: { name: t("Explorador", "Ranger", "Patrulheiro"), hitDie: 10, saves: ["STR", "DEX"], weapons: ["simple", "martial"], armor: ["light", "medium"], shields: true, spellcasting: "WIS", priority: ["DEX", "WIS", "CON", "STR", "INT", "CHA"], multiclass: { armor: ["light", "medium"], shields: true, weapons: ["martial"] } },
  fighter: { name: t("Guerrero", "Fighter", "Guerreiro"), hitDie: 10, saves: ["STR", "CON"], weapons: ["simple", "martial"], armor: ALL_ARMOR, shields: true, priority: ["STR", "CON", "DEX", "WIS", "CHA", "INT"], multiclass: { armor: ["light", "medium"], shields: true, weapons: ["martial"] } },
  sorcerer: { name: t("Hechicero", "Sorcerer", "Feiticeiro"), hitDie: 6, saves: ["CON", "CHA"], weapons: ["simple"], armor: [], shields: false, spellcasting: "CHA", priority: ["CHA", "CON", "DEX", "WIS", "INT", "STR"], multiclass: {} },
  wizard: { name: t("Mago", "Wizard", "Mago"), hitDie: 6, saves: ["INT", "WIS"], weapons: ["simple"], armor: [], shields: false, spellcasting: "INT", priority: ["INT", "CON", "DEX", "WIS", "CHA", "STR"], multiclass: {} },
  monk: { name: t("Monje", "Monk", "Monge"), hitDie: 8, saves: ["STR", "DEX"], weapons: ["simple"], martialIf: ["light"], armor: [], shields: false, unarmoredDefense: "WIS", priority: ["DEX", "WIS", "CON", "STR", "INT", "CHA"], multiclass: {} },
  paladin: { name: t("Paladín", "Paladin", "Paladino"), hitDie: 10, saves: ["WIS", "CHA"], weapons: ["simple", "martial"], armor: ALL_ARMOR, shields: true, spellcasting: "CHA", priority: ["STR", "CHA", "CON", "WIS", "DEX", "INT"], multiclass: { armor: ["light", "medium"], shields: true, weapons: ["martial"] } },
  rogue: { name: t("Pícaro", "Rogue", "Ladino"), hitDie: 8, saves: ["DEX", "INT"], weapons: ["simple"], martialIf: ["finesse", "light"], armor: ["light"], shields: false, priority: ["DEX", "INT", "CON", "CHA", "WIS", "STR"], multiclass: { armor: ["light"] } },
  /** Gente común: sin salvaciones de clase, solo armas sencillas. */
  civilian: { name: t("Civil", "Civilian", "Civil"), hitDie: 8, saves: [], weapons: ["simple"], armor: [], shields: false, priority: ["CON", "WIS", "CHA", "DEX", "STR", "INT"], multiclass: {} },
} as const satisfies Record<string, ClassData>;
export type ClassId = keyof typeof CLASSES;

/** Todas las clases de la tabla, Civil incluida. */
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];
/** Las 12 clases de aventurero de la SRD 2024 (sin Civil). */
export const SRD_CLASS_IDS = CLASS_IDS.filter((id): id is Exclude<ClassId, "civilian"> => id !== "civilian");

/** Clase homebrew (fuera de tabla): como Civil, d8 y sin salvaciones. El nombre lo pone el texto escrito. */
export const GENERIC_CLASS: Omit<ClassData, "name"> = (({ name: _, ...rest }) => rest)(CLASSES.civilian);

/** Nombres de las clases para elegir en la hoja: las de la SRD en orden alfabético del idioma y Civil al final. */
export function classNames(locale: Locale): string[] {
  const srd = SRD_CLASS_IDS.map((id) => CLASSES[id].name[locale]).sort((a, b) => a.localeCompare(b, locale));
  return [...srd, CLASSES.civilian.name[locale]];
}

/** Dados de golpe que puede tener una clase (también una homebrew). */
export const HIT_DICE = [6, 8, 10, 12] as const;
export type HitDie = (typeof HIT_DICE)[number];

/** Subclases de la SRD 5.2: una por clase. Una subclase fuera de tabla (homebrew) viaja como texto. */
export interface SubclassData { name: Localized; classId: Exclude<ClassId, "civilian"> }
export const SUBCLASSES = {
  berserker: { name: t("Senda del Berserker", "Path of the Berserker", "Caminho do Berserker"), classId: "barbarian" },
  lore: { name: t("Colegio del Conocimiento", "College of Lore", "Colégio do Conhecimento"), classId: "bard" },
  fiend: { name: t("Patrón Infernal", "Fiend Patron", "Patrono Ínfero"), classId: "warlock" },
  life: { name: t("Dominio de la Vida", "Life Domain", "Domínio da Vida"), classId: "cleric" },
  land: { name: t("Círculo de la Tierra", "Circle of the Land", "Círculo da Terra"), classId: "druid" },
  hunter: { name: t("Cazador", "Hunter", "Caçador"), classId: "ranger" },
  champion: { name: t("Campeón", "Champion", "Campeão"), classId: "fighter" },
  draconic: { name: t("Hechicería Dracónica", "Draconic Sorcery", "Feitiçaria Dracônica"), classId: "sorcerer" },
  evoker: { name: t("Evocador", "Evoker", "Evocador"), classId: "wizard" },
  open_hand: { name: t("Guerrero de la Mano Abierta", "Warrior of the Open Hand", "Guerreiro da Mão Aberta"), classId: "monk" },
  devotion: { name: t("Juramento de Devoción", "Oath of Devotion", "Juramento de Devoção"), classId: "paladin" },
  thief: { name: t("Ladrón", "Thief", "Ladrão"), classId: "rogue" },
} as const satisfies Record<string, SubclassData>;
export type SubclassId = keyof typeof SUBCLASSES;

/** Trasfondos de la SRD 5.2. Uno fuera de tabla (homebrew) viaja como texto. */
export const BACKGROUNDS = {
  acolyte: { name: t("Acólito", "Acolyte", "Acólito") },
  criminal: { name: t("Criminal", "Criminal", "Criminoso") },
  sage: { name: t("Sabio", "Sage", "Sábio") },
  soldier: { name: t("Soldado", "Soldier", "Soldado") },
} as const satisfies Record<string, { name: Localized }>;
export type BackgroundId = keyof typeof BACKGROUNDS;

/** `darkvision` en metros. `traits`: los rasgos de especie, por idioma. */
export interface SpeciesData { name: Localized; size: Size; speed: number; darkvision?: number; traits: Localized }
export const SPECIES = {
  aasimar: {
    name: t("Aasimar", "Aasimar", "Aasimar"), size: "M", speed: 9, darkvision: 18,
    traits: t(
      "Resistencia celestial. Manos curativas. Portador de luz.",
      "Celestial Resistance. Healing Hands. Light Bearer.",
      "Resistência Celestial. Mãos Curativas. Portador da Luz.",
    ),
  },
  dragonborn: {
    name: t("Dracónido", "Dragonborn", "Draconato"), size: "M", speed: 9, darkvision: 18,
    traits: t(
      "Arma de aliento. Resistencia al daño de su linaje.",
      "Breath Weapon. Damage Resistance of their ancestry.",
      "Arma de Sopro. Resistência a Dano da sua ancestralidade.",
    ),
  },
  elf: {
    name: t("Elfo", "Elf", "Elfo"), size: "M", speed: 9, darkvision: 18,
    traits: t(
      "Linaje feérico. Sentidos agudos. Trance.",
      "Fey Ancestry. Keen Senses. Trance.",
      "Ancestralidade Feérica. Sentidos Aguçados. Transe.",
    ),
  },
  dwarf: {
    name: t("Enano", "Dwarf", "Anão"), size: "M", speed: 9, darkvision: 36,
    traits: t(
      "Resistencia enana. Aguante enano. Afinidad con la piedra.",
      "Dwarven Resilience. Dwarven Toughness. Stonecunning.",
      "Resiliência Anã. Robustez Anã. Especialização em Rochas.",
    ),
  },
  gnome: {
    name: t("Gnomo", "Gnome", "Gnomo"), size: "S", speed: 9, darkvision: 18,
    traits: t("Astucia gnoma. Linaje gnomo.", "Gnomish Cunning. Gnomish Lineage.", "Astúcia Gnômica. Linhagem Gnômica."),
  },
  goliath: {
    name: t("Goliat", "Goliath", "Golias"), size: "M", speed: 10.5,
    traits: t(
      "Ascendencia gigante. Complexión poderosa.",
      "Giant Ancestry. Powerful Build.",
      "Ancestralidade Gigante. Constituição Poderosa.",
    ),
  },
  human: {
    name: t("Humano", "Human", "Humano"), size: "M", speed: 9,
    traits: t("Ingenioso. Hábil. Versátil.", "Resourceful. Skillful. Versatile.", "Engenhoso. Habilidoso. Versátil."),
  },
  halfling: {
    name: t("Mediano", "Halfling", "Halfling"), size: "S", speed: 9,
    traits: t(
      "Valiente. Agilidad mediana. Afortunado. Sigilo natural.",
      "Brave. Halfling Nimbleness. Luck. Naturally Stealthy.",
      "Corajoso. Agilidade Halfling. Sortudo. Furtividade Natural.",
    ),
  },
  orc: {
    name: t("Orco", "Orc", "Orc"), size: "M", speed: 9, darkvision: 36,
    traits: t(
      "Descarga de adrenalina. Aguante implacable.",
      "Adrenaline Rush. Relentless Endurance.",
      "Descarga de Adrenalina. Resistência Implacável.",
    ),
  },
  tiefling: {
    name: t("Tiefling", "Tiefling", "Tiefling"), size: "M", speed: 9, darkvision: 18,
    traits: t(
      "Legado infernal. Presencia de otro mundo.",
      "Fiendish Legacy. Otherworldly Presence.",
      "Legado Infernal. Presença Sobrenatural.",
    ),
  },
} as const satisfies Record<string, SpeciesData>;
export type SpeciesId = keyof typeof SPECIES;
/** Para especies fuera de tabla (homebrew): se conserva el texto como nombre y se usan estos valores. */
export const GENERIC_SPECIES: Omit<SpeciesData, "name"> = { size: "M", speed: 9, traits: sameInAllLocales("") };

/**
 * Tipos de criatura de la SRD 2024, con su género en español y portugués: el tamaño y el alineamiento de la línea
 * del bloque concuerdan con él. Un tipo fuera de tabla (homebrew) viaja como texto, se muestra tal cual y va en
 * masculino.
 */
export const CREATURE_TYPES = {
  aberration: { name: t("Aberración", "Aberration", "Aberração"), gender: gender("f", "f") },
  beast: { name: t("Bestia", "Beast", "Fera"), gender: gender("f", "f") },
  celestial: { name: t("Celestial", "Celestial", "Celestial"), gender: gender("m", "m") },
  construct: { name: t("Constructo", "Construct", "Constructo"), gender: gender("m", "m") },
  dragon: { name: t("Dragón", "Dragon", "Dragão"), gender: gender("m", "m") },
  elemental: { name: t("Elemental", "Elemental", "Elemental"), gender: gender("m", "m") },
  fey: { name: t("Feérico", "Fey", "Fada"), gender: gender("m", "f") },
  fiend: { name: t("Infernal", "Fiend", "Corruptor"), gender: gender("m", "m") },
  giant: { name: t("Gigante", "Giant", "Gigante"), gender: gender("m", "m") },
  humanoid: { name: t("Humanoide", "Humanoid", "Humanoide"), gender: gender("m", "m") },
  monstrosity: { name: t("Monstruosidad", "Monstrosity", "Monstruosidade"), gender: gender("f", "f") },
  ooze: { name: t("Cieno", "Ooze", "Limo"), gender: gender("m", "m") },
  plant: { name: t("Planta", "Plant", "Planta"), gender: gender("f", "f") },
  undead: { name: t("Muerto viviente", "Undead", "Morto-vivo"), gender: gender("m", "m") },
} as const satisfies Record<string, { name: Localized; gender: { readonly es: GrammaticalGender; readonly pt: GrammaticalGender } }>;
export type CreatureTypeId = keyof typeof CREATURE_TYPES;

/** Condiciones. En español, los nombres de la SRD 5.1; en portugués, traducción propia. */
export const CONDITIONS = {
  blinded: { name: t("Cegado", "Blinded", "Cego") },
  charmed: { name: t("Hechizado", "Charmed", "Enfeitiçado") },
  deafened: { name: t("Ensordecido", "Deafened", "Surdo") },
  exhaustion: { name: t("Cansancio", "Exhaustion", "Exaustão") },
  frightened: { name: t("Asustado", "Frightened", "Amedrontado") },
  grappled: { name: t("Agarrado", "Grappled", "Agarrado") },
  incapacitated: { name: t("Incapacitado", "Incapacitated", "Incapacitado") },
  invisible: { name: t("Invisible", "Invisible", "Invisível") },
  paralyzed: { name: t("Paralizado", "Paralyzed", "Paralisado") },
  petrified: { name: t("Petrificado", "Petrified", "Petrificado") },
  poisoned: { name: t("Envenenado", "Poisoned", "Envenenado") },
  prone: { name: t("Derribado", "Prone", "Caído") },
  restrained: { name: t("Apresado", "Restrained", "Contido") },
  stunned: { name: t("Aturdido", "Stunned", "Atordoado") },
  unconscious: { name: t("Inconsciente", "Unconscious", "Inconsciente") },
} as const satisfies Record<string, { name: Localized }>;
export type Condition = keyof typeof CONDITIONS;

/** Valor de desafío, bonificador de competencia y PX, de menor a mayor. */
const CHALLENGE_RATING_TABLE = [
  ["0", 2, 10], ["1/8", 2, 25], ["1/4", 2, 50], ["1/2", 2, 100], ["1", 2, 200], ["2", 2, 450], ["3", 2, 700],
  ["4", 2, 1100], ["5", 3, 1800], ["6", 3, 2300], ["7", 3, 2900], ["8", 3, 3900], ["9", 4, 5000], ["10", 4, 5900],
  ["11", 4, 7200], ["12", 4, 8400], ["13", 5, 10000], ["14", 5, 11500], ["15", 5, 13000], ["16", 5, 15000],
  ["17", 6, 18000], ["18", 6, 20000], ["19", 6, 22000], ["20", 6, 25000], ["21", 7, 33000], ["22", 7, 41000],
  ["23", 7, 50000], ["24", 7, 62000], ["25", 8, 75000], ["26", 8, 90000], ["27", 8, 105000], ["28", 8, 120000],
  ["29", 9, 135000], ["30", 9, 155000],
] as const;

/** Valor de desafío → bonificador de competencia y PX. */
export const CHALLENGE_RATINGS: Record<string, { proficiencyBonus: number; xp: number }> = Object.fromEntries(
  CHALLENGE_RATING_TABLE.map(([cr, proficiencyBonus, xp]) => [cr, { proficiencyBonus, xp }]),
);
/**
 * Los valores de desafío de menor a mayor. `Object.keys(CHALLENGE_RATINGS)` no sirve para eso: JavaScript ordena
 * primero las claves que parecen enteros («0», «1»… «30») y deja «1/8», «1/4» y «1/2» al final.
 */
export const CHALLENGE_RATING_LIST: readonly string[] = CHALLENGE_RATING_TABLE.map(([cr]) => cr);

/**
 * Idiomas que hablan las criaturas de la SRD, más la telepatía. La clave es el nombre en inglés tal como figura en
 * `langs` del payload (con el apóstrofo curvo de «Thieves’ Cant»): es lo que busca el filtro de idioma del Bestiario.
 * Los nombres en español y portugués son los de los lotes traducidos y del glosario.
 */
export const LANGUAGES = {
  Common: { name: t("Común", "Common", "Comum") },
  Draconic: { name: t("Dracónico", "Draconic", "Dracônico") },
  Primordial: { name: t("Primordial", "Primordial", "Primordial") },
  Abyssal: { name: t("Abisal", "Abyssal", "Abissal") },
  Infernal: { name: t("Infernal", "Infernal", "Infernal") },
  Giant: { name: t("Gigante", "Giant", "Gigante") },
  Elvish: { name: t("Élfico", "Elvish", "Élfico") },
  Sylvan: { name: t("Silvano", "Sylvan", "Silvestre") },
  Celestial: { name: t("Celestial", "Celestial", "Celestial") },
  Goblin: { name: t("Goblin", "Goblin", "Goblin") },
  Aquan: { name: t("Acuano", "Aquan", "Aquano") },
  Ignan: { name: t("Ígneo", "Ignan", "Ignano") },
  Auran: { name: t("Aurano", "Auran", "Aurano") },
  Terran: { name: t("Terrano", "Terran", "Terrano") },
  "Deep Speech": { name: t("Habla de las profundidades", "Deep Speech", "Dialeto Obscuro") },
  "Thieves’ Cant": { name: t("Jerga de ladrones", "Thieves’ Cant", "Gíria dos Ladrões") },
  Druidic: { name: t("Druídico", "Druidic", "Druídico") },
  Undercommon: { name: t("Infracomún", "Undercommon", "Subcomum") },
  telepathy: { name: t("Telepatía", "Telepathy", "Telepatia") },
} as const satisfies Record<string, { name: Localized }>;
export type LanguageId = keyof typeof LANGUAGES;
