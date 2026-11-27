export const ABILITIES = ["STR", "DEX", "CON", "INT", "WIS", "CHA"] as const;
export type Ability = (typeof ABILITIES)[number];

/** Nombre y abreviatura en español (lo que se muestra) y nombre en inglés (para normalizar). */
export const ABILITY_INFO: Record<Ability, { name: string; abbr: string; en: string }> = {
  STR: { name: "Fuerza", abbr: "FUE", en: "Strength" },
  DEX: { name: "Destreza", abbr: "DES", en: "Dexterity" },
  CON: { name: "Constitución", abbr: "CON", en: "Constitution" },
  INT: { name: "Inteligencia", abbr: "INT", en: "Intelligence" },
  WIS: { name: "Sabiduría", abbr: "SAB", en: "Wisdom" },
  CHA: { name: "Carisma", abbr: "CAR", en: "Charisma" },
};

/** Pericias con acrónimo de 3 letras. En la hoja: `${ability.toLowerCase()}.${key}`. */
export const SKILLS = {
  ATH: { name: "Atletismo", en: "Athletics", ability: "STR", key: "athletics" },
  ACR: { name: "Acrobacias", en: "Acrobatics", ability: "DEX", key: "acrobatics" },
  SLE: { name: "Juego de manos", en: "Sleight of Hand", ability: "DEX", key: "sleight_of_hand" },
  STE: { name: "Sigilo", en: "Stealth", ability: "DEX", key: "stealth" },
  ARC: { name: "Conocimiento arcano", en: "Arcana", ability: "INT", key: "arcana" },
  HIS: { name: "Historia", en: "History", ability: "INT", key: "history" },
  INV: { name: "Investigación", en: "Investigation", ability: "INT", key: "investigation" },
  NAT: { name: "Naturaleza", en: "Nature", ability: "INT", key: "nature" },
  REL: { name: "Religión", en: "Religion", ability: "INT", key: "religion" },
  MED: { name: "Medicina", en: "Medicine", ability: "WIS", key: "medicine" },
  PER: { name: "Percepción", en: "Perception", ability: "WIS", key: "perception" },
  INS: { name: "Perspicacia", en: "Insight", ability: "WIS", key: "insight" },
  SUR: { name: "Supervivencia", en: "Survival", ability: "WIS", key: "survival" },
  ANI: { name: "Trato con animales", en: "Animal Handling", ability: "WIS", key: "animal_handling" },
  DEC: { name: "Engaño", en: "Deception", ability: "CHA", key: "deception" },
  PRF: { name: "Interpretación", en: "Performance", ability: "CHA", key: "performance" },
  ITM: { name: "Intimidación", en: "Intimidation", ability: "CHA", key: "intimidation" },
  PRS: { name: "Persuasión", en: "Persuasion", ability: "CHA", key: "persuasion" },
} as const satisfies Record<string, { name: string; en: string; ability: Ability; key: string }>;
export type Skill = keyof typeof SKILLS;
export const SKILL_LIST = Object.keys(SKILLS) as Skill[];

export const ALIGNMENTS = {
  LG: { name: "Legal bueno" }, NG: { name: "Neutral bueno" }, CG: { name: "Caótico bueno" },
  LN: { name: "Legal neutral" }, N: { name: "Neutral" }, CN: { name: "Caótico neutral" },
  LE: { name: "Legal malvado" }, NE: { name: "Neutral malvado" }, CE: { name: "Caótico malvado" },
  U: { name: "Sin alineamiento" },
} as const satisfies Record<string, { name: string }>;
export type Alignment = keyof typeof ALIGNMENTS;

/** Tamaño → nombre, abreviatura en español (la de la hoja) y dado de golpe de las criaturas de ese tamaño. */
export const SIZES = {
  T: { name: "Diminuto", abbr: "D", hitDie: 4 },
  S: { name: "Pequeño", abbr: "P", hitDie: 6 },
  M: { name: "Mediano", abbr: "M", hitDie: 8 },
  L: { name: "Grande", abbr: "G", hitDie: 10 },
  H: { name: "Enorme", abbr: "E", hitDie: 12 },
  G: { name: "Gargantuesco", abbr: "Ga", hitDie: 20 },
} as const satisfies Record<string, { name: string; abbr: string; hitDie: number }>;
export type Size = keyof typeof SIZES;

export const DAMAGE_TYPES = {
  bludgeoning: { name: "contundente" }, slashing: { name: "cortante" }, piercing: { name: "perforante" },
  acid: { name: "ácido" }, cold: { name: "frío" }, fire: { name: "fuego" }, force: { name: "fuerza" },
  necrotic: { name: "necrótico" }, psychic: { name: "psíquico" }, radiant: { name: "radiante" },
  lightning: { name: "relámpago" }, thunder: { name: "trueno" }, poison: { name: "veneno" },
} as const satisfies Record<string, { name: string }>;
export type DamageType = keyof typeof DAMAGE_TYPES;

export const WEAPON_PROPERTIES = {
  finesse: { name: "sutil" }, light: { name: "ligera" }, thrown: { name: "arrojadiza" },
  versatile: { name: "versátil" }, two_handed: { name: "a dos manos" }, ranged: { name: "distancia" },
  reach: { name: "alcance" }, heavy: { name: "pesada" },
} as const satisfies Record<string, { name: string }>;
export type WeaponProperty = keyof typeof WEAPON_PROPERTIES;

export type WeaponCategory = "simple" | "martial";
export interface WeaponData {
  name: string;
  category: WeaponCategory;
  die: string;
  damageType: DamageType;
  properties: readonly WeaponProperty[];
}

const w = (name: string, category: WeaponCategory, die: string, damageType: DamageType, ...properties: WeaponProperty[]): WeaponData =>
  ({ name, category, die, damageType, properties });

/** Armas del reglamento 2024 (subconjunto). Lo que no esté acá viaja como arma propia. */
export const WEAPONS = {
  quarterstaff: w("Bastón", "simple", "1d6", "bludgeoning", "versatile"),
  dagger: w("Daga", "simple", "1d4", "piercing", "finesse", "light", "thrown"),
  club: w("Garrote", "simple", "1d4", "bludgeoning", "light"),
  greatclub: w("Gran clava", "simple", "1d8", "bludgeoning", "two_handed"),
  handaxe: w("Hacha de mano", "simple", "1d6", "slashing", "light", "thrown"),
  sickle: w("Hoz", "simple", "1d4", "slashing", "light"),
  javelin: w("Jabalina", "simple", "1d6", "piercing", "thrown"),
  spear: w("Lanza", "simple", "1d6", "piercing", "thrown", "versatile"),
  light_hammer: w("Martillo ligero", "simple", "1d4", "bludgeoning", "light", "thrown"),
  mace: w("Maza", "simple", "1d6", "bludgeoning"),
  shortbow: w("Arco corto", "simple", "1d6", "piercing", "ranged", "two_handed"),
  light_crossbow: w("Ballesta ligera", "simple", "1d8", "piercing", "ranged", "two_handed"),
  dart: w("Dardo", "simple", "1d4", "piercing", "finesse", "thrown"),
  sling: w("Honda", "simple", "1d4", "bludgeoning", "ranged"),
  halberd: w("Alabarda", "martial", "1d10", "slashing", "heavy", "reach", "two_handed"),
  longbow: w("Arco largo", "martial", "1d8", "piercing", "ranged", "heavy", "two_handed"),
  scimitar: w("Cimitarra", "martial", "1d6", "slashing", "finesse", "light"),
  shortsword: w("Espada corta", "martial", "1d6", "piercing", "finesse", "light"),
  longsword: w("Espada larga", "martial", "1d8", "slashing", "versatile"),
  rapier: w("Estoque", "martial", "1d8", "piercing", "finesse"),
  greataxe: w("Gran hacha", "martial", "1d12", "slashing", "heavy", "two_handed"),
  battleaxe: w("Hacha de batalla", "martial", "1d8", "slashing", "versatile"),
  whip: w("Látigo", "martial", "1d4", "slashing", "finesse", "reach"),
  greatsword: w("Mandoble", "martial", "2d6", "slashing", "heavy", "two_handed"),
  flail: w("Mangual", "martial", "1d8", "bludgeoning"),
  warhammer: w("Martillo de guerra", "martial", "1d8", "bludgeoning", "versatile"),
} as const satisfies Record<string, WeaponData>;
export type WeaponId = keyof typeof WEAPONS;

export type ArmorType = "light" | "medium" | "heavy";
export const ARMOR = {
  padded: { name: "Acolchada", type: "light", ac: 11 },
  leather: { name: "Cuero", type: "light", ac: 11 },
  studded_leather: { name: "Cuero tachonado", type: "light", ac: 12 },
  hide: { name: "Pieles", type: "medium", ac: 12 },
  chain_shirt: { name: "Camisote de mallas", type: "medium", ac: 13 },
  scale_mail: { name: "Cota de escamas", type: "medium", ac: 14 },
  breastplate: { name: "Coraza", type: "medium", ac: 14 },
  half_plate: { name: "Media armadura", type: "medium", ac: 15 },
  ring_mail: { name: "Cota de anillas", type: "heavy", ac: 14 },
  chain_mail: { name: "Cota de mallas", type: "heavy", ac: 16 },
  splint: { name: "Bandas", type: "heavy", ac: 17 },
  plate: { name: "Placas", type: "heavy", ac: 18 },
} as const satisfies Record<string, { name: string; type: ArmorType; ac: number }>;
export type ArmorId = keyof typeof ARMOR;

export interface ClassData {
  name: string;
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
  barbarian: { name: "Bárbaro", hitDie: 12, saves: ["STR", "CON"], weapons: ["simple", "martial"], armor: ["light", "medium"], shields: true, unarmoredDefense: "CON", priority: ["STR", "CON", "DEX", "WIS", "CHA", "INT"], multiclass: { shields: true, weapons: ["martial"] } },
  bard: { name: "Bardo", hitDie: 8, saves: ["DEX", "CHA"], weapons: ["simple"], armor: ["light"], shields: false, spellcasting: "CHA", priority: ["CHA", "DEX", "CON", "WIS", "INT", "STR"], multiclass: { armor: ["light"] } },
  warlock: { name: "Brujo", hitDie: 8, saves: ["WIS", "CHA"], weapons: ["simple"], armor: ["light"], shields: false, spellcasting: "CHA", priority: ["CHA", "CON", "DEX", "WIS", "INT", "STR"], multiclass: { armor: ["light"] } },
  cleric: { name: "Clérigo", hitDie: 8, saves: ["WIS", "CHA"], weapons: ["simple"], armor: ["light", "medium"], shields: true, spellcasting: "WIS", priority: ["WIS", "CON", "STR", "CHA", "DEX", "INT"], multiclass: { armor: ["light", "medium"], shields: true } },
  druid: { name: "Druida", hitDie: 8, saves: ["INT", "WIS"], weapons: ["simple"], armor: ["light"], shields: true, spellcasting: "WIS", priority: ["WIS", "CON", "DEX", "INT", "CHA", "STR"], multiclass: { armor: ["light"], shields: true } },
  ranger: { name: "Explorador", hitDie: 10, saves: ["STR", "DEX"], weapons: ["simple", "martial"], armor: ["light", "medium"], shields: true, spellcasting: "WIS", priority: ["DEX", "WIS", "CON", "STR", "INT", "CHA"], multiclass: { armor: ["light", "medium"], shields: true, weapons: ["martial"] } },
  fighter: { name: "Guerrero", hitDie: 10, saves: ["STR", "CON"], weapons: ["simple", "martial"], armor: ALL_ARMOR, shields: true, priority: ["STR", "CON", "DEX", "WIS", "CHA", "INT"], multiclass: { armor: ["light", "medium"], shields: true, weapons: ["martial"] } },
  sorcerer: { name: "Hechicero", hitDie: 6, saves: ["CON", "CHA"], weapons: ["simple"], armor: [], shields: false, spellcasting: "CHA", priority: ["CHA", "CON", "DEX", "WIS", "INT", "STR"], multiclass: {} },
  wizard: { name: "Mago", hitDie: 6, saves: ["INT", "WIS"], weapons: ["simple"], armor: [], shields: false, spellcasting: "INT", priority: ["INT", "CON", "DEX", "WIS", "CHA", "STR"], multiclass: {} },
  monk: { name: "Monje", hitDie: 8, saves: ["STR", "DEX"], weapons: ["simple"], martialIf: ["light"], armor: [], shields: false, unarmoredDefense: "WIS", priority: ["DEX", "WIS", "CON", "STR", "INT", "CHA"], multiclass: {} },
  paladin: { name: "Paladín", hitDie: 10, saves: ["WIS", "CHA"], weapons: ["simple", "martial"], armor: ALL_ARMOR, shields: true, spellcasting: "CHA", priority: ["STR", "CHA", "CON", "WIS", "DEX", "INT"], multiclass: { armor: ["light", "medium"], shields: true, weapons: ["martial"] } },
  rogue: { name: "Pícaro", hitDie: 8, saves: ["DEX", "INT"], weapons: ["simple"], martialIf: ["finesse", "light"], armor: ["light"], shields: false, priority: ["DEX", "INT", "CON", "CHA", "WIS", "STR"], multiclass: { armor: ["light"] } },
  /** Gente común: sin salvaciones de clase, solo armas sencillas. */
  civilian: { name: "Civil", hitDie: 8, saves: [], weapons: ["simple"], armor: [], shields: false, priority: ["CON", "WIS", "CHA", "DEX", "STR", "INT"], multiclass: {} },
} as const satisfies Record<string, ClassData>;
export type ClassId = keyof typeof CLASSES;

/** `darkvision` en metros. */
export interface SpeciesData { name: string; size: Size; speed: number; darkvision?: number; traits: string }
export const SPECIES = {
  aasimar: { name: "Aasimar", size: "M", speed: 9, darkvision: 18, traits: "Resistencia celestial. Manos curativas. Portador de luz." },
  dragonborn: { name: "Dracónido", size: "M", speed: 9, darkvision: 18, traits: "Arma de aliento. Resistencia al daño de su linaje." },
  elf: { name: "Elfo", size: "M", speed: 9, darkvision: 18, traits: "Linaje feérico. Sentidos agudos. Trance." },
  dwarf: { name: "Enano", size: "M", speed: 9, darkvision: 36, traits: "Resistencia enana. Aguante enano. Afinidad con la piedra." },
  gnome: { name: "Gnomo", size: "S", speed: 9, darkvision: 18, traits: "Astucia gnoma. Linaje gnomo." },
  goliath: { name: "Goliat", size: "M", speed: 10.5, traits: "Ascendencia gigante. Complexión poderosa." },
  human: { name: "Humano", size: "M", speed: 9, traits: "Ingenioso. Hábil. Versátil." },
  halfling: { name: "Mediano", size: "S", speed: 9, traits: "Valiente. Agilidad mediana. Afortunado. Sigilo natural." },
  orc: { name: "Orco", size: "M", speed: 9, darkvision: 36, traits: "Descarga de adrenalina. Aguante implacable." },
  tiefling: { name: "Tiefling", size: "M", speed: 9, darkvision: 18, traits: "Legado infernal. Presencia de otro mundo." },
} as const satisfies Record<string, SpeciesData>;
export type SpeciesId = keyof typeof SPECIES;
/** Para especies fuera de tabla (homebrew): se conserva el texto como nombre y se usan estos valores. */
export const GENERIC_SPECIES: Omit<SpeciesData, "name"> = { size: "M", speed: 9, traits: "" };

/** Valor de desafío → bonificador de competencia y PX. */
export const CHALLENGE_RATINGS: Record<string, { proficiencyBonus: number; xp: number }> = Object.fromEntries(
  ([
    ["0", 2, 10], ["1/8", 2, 25], ["1/4", 2, 50], ["1/2", 2, 100], ["1", 2, 200], ["2", 2, 450], ["3", 2, 700],
    ["4", 2, 1100], ["5", 3, 1800], ["6", 3, 2300], ["7", 3, 2900], ["8", 3, 3900], ["9", 4, 5000], ["10", 4, 5900],
    ["11", 4, 7200], ["12", 4, 8400], ["13", 5, 10000], ["14", 5, 11500], ["15", 5, 13000], ["16", 5, 15000],
    ["17", 6, 18000], ["18", 6, 20000], ["19", 6, 22000], ["20", 6, 25000], ["21", 7, 33000], ["22", 7, 41000],
    ["23", 7, 50000], ["24", 7, 62000], ["25", 8, 75000], ["26", 8, 90000], ["27", 8, 105000], ["28", 8, 120000],
    ["29", 9, 135000], ["30", 9, 155000],
  ] as const).map(([cr, proficiencyBonus, xp]) => [cr, { proficiencyBonus, xp }]),
);
