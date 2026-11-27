/**
 * Generador de civiles de mentira. Simula el pipeline real en dos pasos:
 *   1. la "tool" de dados tira los atributos y los reparte (acá: `Dice` de @repo/rules);
 *   2. el "modelo" elige competencias, equipo y narrativa (acá: tablas por oficio).
 * Devuelve el JSON compacto (`CivilianPayload`): nada calculado. Lo calculado lo pone `Civilian.toSheetValues()`.
 * Es determinístico para una misma entrada + semilla.
 */
import { traitFromLine, Dice, mulberry32, type Ability, type Alignment, type CivilianPayload, type Skill } from "@repo/rules";
import {
  AGES,
  PROFESSIONS,
  SPECIES_OPTIONS,
  TONES,
  labelOf,
  type Age,
  type CivilianRequest,
  type CivilianSpecies,
  type GeneratedCivilian,
  type Profession,
  type Tone,
} from "./contract";

/** Arma de tabla (id) o propia (`{ name, dice, dmg, props }`). */
type PayloadWeapon = NonNullable<CivilianPayload["weapons"]>[number];

interface ProfessionData {
  /** Trasfondo: texto libre que se muestra en la hoja. */
  background: string;
  /** Atributo que la tool prioriza al repartir las tiradas. */
  ability: Ability;
  prof: [Skill, Skill];
  weapon: PayloadWeapon;
  armor?: string;
  tools: string[];
  gear: string[];
  trait: string;
}

const PROFESSION_DATA: Record<Profession, ProfessionData> = {
  blacksmith: {
    background: "Artesano",
    ability: "STR",
    prof: ["ATH", "INV"],
    weapon: "light_hammer",
    tools: ["Herramientas de herrero"],
    gear: ["Mandil de cuero", "Tenazas", "Saco de clavos"],
    trait: "Ojo de forja: tasa a simple vista el valor y la calidad de cualquier objeto de metal.",
  },
  innkeeper: {
    background: "Mercader",
    ability: "CHA",
    prof: ["INS", "PRS"],
    weapon: { name: "Cuchillo de cocina", dice: "1d4", dmg: "piercing", props: ["finesse", "light"] },
    tools: ["Utensilios de cocinero"],
    gear: ["Delantal", "Llavero de la posada", "Libro de cuentas", "Odre de vino"],
    trait: "Oídos de barra: sabe qué forastero llegó, cuándo y con quién habló.",
  },
  guard: {
    background: "Soldado",
    ability: "STR",
    prof: ["ATH", "ITM"],
    weapon: "spear",
    armor: "padded",
    tools: ["Juego de dados"],
    gear: ["Farol", "Silbato", "Insignia de la ronda"],
    trait: "Ronda nocturna: conoce cada callejón, portón y atajo de su barrio.",
  },
  farmer: {
    background: "Granjero",
    ability: "CON",
    prof: ["ANI", "NAT"],
    weapon: "sickle",
    tools: ["Herramientas de carpintero"],
    gear: ["Sombrero de paja", "Saco de semillas", "Cuerda de cáñamo"],
    trait: "Tiempo de cosecha: predice el clima del día siguiente mirando el cielo.",
  },
  merchant: {
    background: "Mercader",
    ability: "CHA",
    prof: ["PRS", "INS"],
    weapon: "dagger",
    tools: ["Herramientas de navegante"],
    gear: ["Balanza", "Pesas", "Ábaco", "Carta de crédito de un gremio"],
    trait: "Regateo: consigue un descuento justo en casi cualquier mercado.",
  },
  priest: {
    background: "Acólito",
    ability: "WIS",
    prof: ["REL", "INS"],
    weapon: "quarterstaff",
    tools: ["Útiles de caligrafía"],
    gear: ["Hábito", "Símbolo sagrado de madera", "Incienso", "Libro de oraciones"],
    trait: "Refugio de fe: el templo de su orden le da techo y comida.",
  },
  scribe: {
    background: "Escriba",
    ability: "INT",
    prof: ["INV", "HIS"],
    weapon: "dagger",
    tools: ["Útiles de caligrafía"],
    gear: ["Pluma", "Tinta", "Pergaminos", "Sello de lacre"],
    trait: "Letra fina: falsifica o reconoce firmas y documentos oficiales.",
  },
  sailor: {
    background: "Marinero",
    ability: "DEX",
    prof: ["ACR", "PER"],
    weapon: "club",
    tools: ["Herramientas de navegante"],
    gear: ["Cuerda de seda", "Gancho de estiba", "Pipa", "Amuleto de la marea"],
    trait: "Pasaje: consigue lugar en un barco a cambio de trabajo a bordo.",
  },
  minstrel: {
    background: "Artista ambulante",
    ability: "CHA",
    prof: ["PRF", "SLE"],
    weapon: "dagger",
    tools: ["Laúd"],
    gear: ["Ropa vistosa", "Cancionero", "Máscara de feria"],
    trait: "A la gorra: con una función en la plaza paga cena y cama para la noche.",
  },
  healer: {
    background: "Ermitaño",
    ability: "WIS",
    prof: ["MED", "NAT"],
    weapon: "quarterstaff",
    tools: ["Útiles de herborista"],
    gear: ["Vendas", "Frascos de ungüento", "Morral de hierbas"],
    trait: "Mano de curandera: estabiliza a un herido sin tirar Medicina.",
  },
};

const NAMES: Record<CivilianSpecies, string[]> = {
  human: ["Marta Ollero", "Bruno Cañas", "Inés de Valdeluz", "Tomás Herrera", "Lucía Bermejo", "Ramiro Soto"],
  elf: ["Ilvaren Sauce", "Thaelis Brumaverde", "Naeris Alba", "Aelar Hojarasca"],
  dwarf: ["Brunhilda Yunquefirme", "Thorgrim Barbagris", "Dagna Picoroca", "Orsik Martilloviejo"],
  halfling: ["Rosalba Pieligero", "Milo Buenamesa", "Pipa Colinaverde", "Lindo Mantequero"],
  gnome: ["Nimbra Engranaje", "Fizz Tornillo", "Orla Chispazo", "Bimpo Relojero"],
  orc: ["Grasha Dientefrío", "Murok Puñoancho", "Shura Cenizas", "Dench Medialuna"],
  tiefling: ["Penitencia", "Cenicienta Morra", "Lástima Orbe", "Silencio Vadeo"],
  dragonborn: ["Arjhan Escamacobre", "Sora Ventisca", "Kriv Brasa", "Nala Escarcha"],
};

const SPECIES_LANGUAGE: Record<CivilianSpecies, string> = {
  human: "una lengua regional",
  elf: "Élfico",
  dwarf: "Enano",
  halfling: "Mediano",
  gnome: "Gnómico",
  orc: "Orco",
  tiefling: "Infernal",
  dragonborn: "Dracónico",
};

const APPEARANCE: Record<Age, readonly string[]> = {
  young: ["Manos inquietas y la ropa heredada de un hermano mayor.", "Mira todo con ganas de irse lejos.", "Tiene una cicatriz nueva de la que habla con orgullo."],
  adult: ["Hombros cansados y la mirada de quien hace cuentas.", "Ropa remendada con cuidado; las botas, impecables.", "Huele siempre a su oficio."],
  elder: ["Espalda curva, voz firme y una memoria temible.", "Usa un bastón que no necesita.", "Tiene más arrugas que historias, y muchas historias."],
};

const PERSONALITY: Record<Tone, readonly string[]> = {
  everyday: ["Cumple con lo suyo y espera lo mismo de los demás.", "Le gustan las rutinas y desconfía de las novedades."],
  quaint: ["Tiene un apodo para cada cliente y un refrán para cada ocasión.", "Colecciona cosas inútiles y las regala con ceremonia."],
  grim: ["Perdió a alguien hace poco y todavía no lo dice en voz alta.", "Debe dinero a la gente equivocada."],
  mysterious: ["Sabe cosas que no debería saber y nunca explica cómo.", "Desaparece una noche por luna y vuelve con barro en las botas."],
};

const ALIGNMENT_OPTIONS: Alignment[] = ["LG", "NG", "LN", "N", "CG", "CN"];

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function generateCivilianMock(request: CivilianRequest): GeneratedCivilian {
  const rng = mulberry32(hash(JSON.stringify({ ...request, seed: undefined })) ^ (request.seed ?? 0));
  const dice = new Dice(rng);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;

  const species = request.species ?? pick(SPECIES_OPTIONS).id;
  const profession = request.profession ?? pick(PROFESSIONS).id;
  const age = request.age ?? pick(AGES).id;
  const tone = request.tone ?? pick(TONES).id;
  const data = PROFESSION_DATA[profession];
  const professionLabel = labelOf(PROFESSIONS, profession);

  // Paso 1, la tool: 3d6 (gente común) repartidos con el atributo del oficio primero.
  // Los ancianos priorizan SAB sobre FUE.
  const priority: Ability[] = [data.ability, "CON", "WIS", "DEX", "CHA", "INT", "STR"];
  if (age === "elder") priority.splice(1, 0, "WIS");
  const ab = Dice.assign(dice.rollAbilityScores("3d6"), [...new Set(priority)]);

  // Paso 2, el "modelo": elecciones y narrativa. Ningún número calculado.
  const payload: CivilianPayload = {
    name: pick(NAMES[species]),
    species,
    bg: data.background,
    cls: "civilian",
    lvl: 1,
    abilities: ab,
    prof: [...data.prof],
    weapons: [data.weapon],
    ...(data.armor ? { armor: data.armor } : {}),
    tools: data.tools,
    langs: ["Común", SPECIES_LANGUAGE[species]],
    gear: data.gear,
    traits: [{ name: "Oficio", desc: professionLabel }, traitFromLine(data.trait)],
    look: pick(APPEARANCE[age]),
    story: [request.description, pick(PERSONALITY[tone])].filter(Boolean).join("\n\n"),
    align: pick(ALIGNMENT_OPTIONS),
    coins: { cp: dice.d(20) + 5, sp: dice.d(10), gp: dice.d(4) - 1 },
  };

  const summary = [labelOf(SPECIES_OPTIONS, species), professionLabel, labelOf(AGES, age)].map((s) => s.toLowerCase()).join(", ");
  return { payload, summary: `${payload.name} · ${summary}` };
}
