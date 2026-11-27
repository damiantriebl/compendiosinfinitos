/**
 * Generador de civiles de mentira. Simula el pipeline real en dos pasos:
 *   1. la "tool" de dados tira los atributos y los reparte (acá: `Dice` de @repo/rules);
 *   2. el "modelo" elige competencias, equipo y narrativa (acá: tablas por oficio), en el idioma pedido.
 * Devuelve el JSON compacto (`CivilianPayload`): nada calculado. Lo calculado lo pone `Civilian.toSheetValues()`.
 * Es determinístico para una misma entrada + semilla (el idioma no cambia las tiradas ni las elecciones).
 *
 * El texto libre (trasfondo, equipo, herramientas, idiomas, rasgos, aspecto, historia) se escribe en el idioma
 * de la petición, como lo va a hacer el modelo real. Los nombres de las personas son iguales en los tres.
 */
import { translate, type Locale, type Localized } from "@repo/i18n";
import { traitFromLine, Dice, mulberry32, type Ability, type Alignment, type CivilianPayload, type Skill } from "@repo/rules";
import {
  AGES,
  PROFESSIONS,
  SPECIES_OPTIONS,
  TONES,
  type Age,
  type CivilianRequest,
  type CivilianSpecies,
  type GeneratedCivilian,
  type Profession,
  type Tone,
} from "./contract";

/** Arma de tabla (id) o propia (`{ name, dice, dmg, props }`). */
type PayloadWeapon = NonNullable<CivilianPayload["weapons"]>[number];

/** Arma propia con el nombre en los tres idiomas; se escribe en el idioma de la petición. */
type LocalizedWeapon = string | (Omit<Exclude<PayloadWeapon, string>, "name"> & { name: Localized });

interface ProfessionData {
  /** Nombre del oficio, para el rasgo «Oficio». */
  label: Localized;
  /** Trasfondo: texto libre que se muestra en la hoja (nombres de trasfondo del manual de 2024). */
  background: Localized;
  /** Atributo que la tool prioriza al repartir las tiradas. */
  ability: Ability;
  prof: [Skill, Skill];
  weapon: LocalizedWeapon;
  armor?: string;
  tools: Localized<string[]>;
  gear: Localized<string[]>;
  /** «Nombre: descripción», como lo lee `traitFromLine`. */
  trait: Localized;
}

const PROFESSION_DATA: Record<Profession, ProfessionData> = {
  blacksmith: {
    label: { es: "Herrería", en: "Blacksmith", pt: "Ferraria" },
    background: { es: "Artesano", en: "Artisan", pt: "Artesão" },
    ability: "STR",
    prof: ["ATH", "INV"],
    weapon: "light_hammer",
    tools: { es: ["Herramientas de herrero"], en: ["Smith's Tools"], pt: ["Ferramentas de Ferreiro"] },
    gear: {
      es: ["Mandil de cuero", "Tenazas", "Saco de clavos"],
      en: ["Leather apron", "Tongs", "Sack of nails"],
      pt: ["Avental de couro", "Tenaz", "Saco de pregos"],
    },
    trait: {
      es: "Ojo de forja: tasa a simple vista el valor y la calidad de cualquier objeto de metal.",
      en: "Forge Eye: can judge the value and quality of any metal object at a glance.",
      pt: "Olho de Forja: avalia a olho nu o valor e a qualidade de qualquer objeto de metal.",
    },
  },
  innkeeper: {
    label: { es: "Posada", en: "Innkeeper", pt: "Estalagem" },
    background: { es: "Mercader", en: "Merchant", pt: "Mercador" },
    ability: "CHA",
    prof: ["INS", "PRS"],
    weapon: {
      name: { es: "Cuchillo de cocina", en: "Kitchen knife", pt: "Faca de cozinha" },
      dice: "1d4",
      dmg: "piercing",
      props: ["finesse", "light"],
    },
    tools: { es: ["Utensilios de cocinero"], en: ["Cook's Utensils"], pt: ["Utensílios de Cozinheiro"] },
    gear: {
      es: ["Delantal", "Llavero de la posada", "Libro de cuentas", "Odre de vino"],
      en: ["Apron", "Inn key ring", "Ledger", "Wineskin"],
      pt: ["Avental", "Molho de chaves da estalagem", "Livro-caixa", "Odre de vinho"],
    },
    trait: {
      es: "Oídos de barra: sabe qué forastero llegó, cuándo y con quién habló.",
      en: "Ear at the Bar: knows which stranger arrived, when, and who they talked to.",
      pt: "Ouvido de Balcão: sabe qual forasteiro chegou, quando e com quem falou.",
    },
  },
  guard: {
    label: { es: "Guardia", en: "Guard", pt: "Guarda" },
    background: { es: "Soldado", en: "Soldier", pt: "Soldado" },
    ability: "STR",
    prof: ["ATH", "ITM"],
    weapon: "spear",
    armor: "padded",
    tools: { es: ["Juego de dados"], en: ["Dice Set"], pt: ["Jogo de Dados"] },
    gear: {
      es: ["Farol", "Silbato", "Insignia de la ronda"],
      en: ["Lantern", "Whistle", "Watch badge"],
      pt: ["Lanterna", "Apito", "Insígnia da ronda"],
    },
    trait: {
      es: "Ronda nocturna: conoce cada callejón, portón y atajo de su barrio.",
      en: "Night Watch: knows every alley, gate and shortcut in the neighborhood.",
      pt: "Ronda Noturna: conhece cada beco, portão e atalho do seu bairro.",
    },
  },
  farmer: {
    label: { es: "Granja", en: "Farmer", pt: "Lavoura" },
    background: { es: "Granjero", en: "Farmer", pt: "Fazendeiro" },
    ability: "CON",
    prof: ["ANI", "NAT"],
    weapon: "sickle",
    tools: { es: ["Herramientas de carpintero"], en: ["Carpenter's Tools"], pt: ["Ferramentas de Carpinteiro"] },
    gear: {
      es: ["Sombrero de paja", "Saco de semillas", "Cuerda de cáñamo"],
      en: ["Straw hat", "Sack of seeds", "Hempen rope"],
      pt: ["Chapéu de palha", "Saco de sementes", "Corda de cânhamo"],
    },
    trait: {
      es: "Tiempo de cosecha: predice el clima del día siguiente mirando el cielo.",
      en: "Harvest Sense: predicts tomorrow's weather by reading the sky.",
      pt: "Tempo de Colheita: prevê o clima do dia seguinte olhando para o céu.",
    },
  },
  merchant: {
    label: { es: "Comercio", en: "Merchant", pt: "Comércio" },
    background: { es: "Mercader", en: "Merchant", pt: "Mercador" },
    ability: "CHA",
    prof: ["PRS", "INS"],
    weapon: "dagger",
    tools: { es: ["Herramientas de navegante"], en: ["Navigator's Tools"], pt: ["Ferramentas de Navegador"] },
    gear: {
      es: ["Balanza", "Pesas", "Ábaco", "Carta de crédito de un gremio"],
      en: ["Scale", "Weights", "Abacus", "Guild letter of credit"],
      pt: ["Balança", "Pesos", "Ábaco", "Carta de crédito de uma guilda"],
    },
    trait: {
      es: "Regateo: consigue un descuento justo en casi cualquier mercado.",
      en: "Haggler: gets a fair discount in almost any market.",
      pt: "Pechincha: consegue um desconto justo em quase qualquer mercado.",
    },
  },
  priest: {
    label: { es: "Templo", en: "Priest", pt: "Templo" },
    background: { es: "Acólito", en: "Acolyte", pt: "Acólito" },
    ability: "WIS",
    prof: ["REL", "INS"],
    weapon: "quarterstaff",
    tools: { es: ["Útiles de caligrafía"], en: ["Calligrapher's Supplies"], pt: ["Suprimentos de Caligrafia"] },
    gear: {
      es: ["Hábito", "Símbolo sagrado de madera", "Incienso", "Libro de oraciones"],
      en: ["Vestments", "Wooden holy symbol", "Incense", "Prayer book"],
      pt: ["Hábito", "Símbolo sagrado de madeira", "Incenso", "Livro de orações"],
    },
    trait: {
      es: "Refugio de fe: el templo de su orden le da techo y comida.",
      en: "Shelter of the Faithful: the temples of their order give them food and a roof.",
      pt: "Abrigo da Fé: o templo da sua ordem lhe dá teto e comida.",
    },
  },
  scribe: {
    label: { es: "Escribanía", en: "Scribe", pt: "Escrivania" },
    background: { es: "Escriba", en: "Scribe", pt: "Escriba" },
    ability: "INT",
    prof: ["INV", "HIS"],
    weapon: "dagger",
    tools: { es: ["Útiles de caligrafía"], en: ["Calligrapher's Supplies"], pt: ["Suprimentos de Caligrafia"] },
    gear: {
      es: ["Pluma", "Tinta", "Pergaminos", "Sello de lacre"],
      en: ["Quill", "Ink", "Parchment", "Wax seal"],
      pt: ["Pena", "Tinta", "Pergaminhos", "Sinete de lacre"],
    },
    trait: {
      es: "Letra fina: falsifica o reconoce firmas y documentos oficiales.",
      en: "Fine Hand: forges or spots forged signatures and official documents.",
      pt: "Letra Fina: falsifica ou reconhece assinaturas e documentos oficiais.",
    },
  },
  sailor: {
    label: { es: "Puerto", en: "Sailor", pt: "Porto" },
    background: { es: "Marinero", en: "Sailor", pt: "Marinheiro" },
    ability: "DEX",
    prof: ["ACR", "PER"],
    weapon: "club",
    tools: { es: ["Herramientas de navegante"], en: ["Navigator's Tools"], pt: ["Ferramentas de Navegador"] },
    gear: {
      es: ["Cuerda de seda", "Gancho de estiba", "Pipa", "Amuleto de la marea"],
      en: ["Silk rope", "Cargo hook", "Pipe", "Tide charm"],
      pt: ["Corda de seda", "Gancho de estiva", "Cachimbo", "Amuleto da maré"],
    },
    trait: {
      es: "Pasaje: consigue lugar en un barco a cambio de trabajo a bordo.",
      en: "Ship's Passage: can get a berth on a ship in exchange for work on board.",
      pt: "Passagem: consegue lugar em um navio em troca de trabalho a bordo.",
    },
  },
  minstrel: {
    label: { es: "Juglaría", en: "Minstrel", pt: "Menestrel" },
    background: { es: "Artista ambulante", en: "Entertainer", pt: "Artista" },
    ability: "CHA",
    prof: ["PRF", "SLE"],
    weapon: "dagger",
    tools: { es: ["Laúd"], en: ["Lute"], pt: ["Alaúde"] },
    gear: {
      es: ["Ropa vistosa", "Cancionero", "Máscara de feria"],
      en: ["Colorful clothes", "Songbook", "Fair mask"],
      pt: ["Roupas vistosas", "Cancioneiro", "Máscara de feira"],
    },
    trait: {
      es: "A la gorra: con una función en la plaza paga cena y cama para la noche.",
      en: "Pass the Hat: one show in the square pays for supper and a bed for the night.",
      pt: "Passar o Chapéu: com uma apresentação na praça paga o jantar e a cama da noite.",
    },
  },
  healer: {
    label: { es: "Curandería", en: "Healer", pt: "Cura" },
    background: { es: "Ermitaño", en: "Hermit", pt: "Eremita" },
    ability: "WIS",
    prof: ["MED", "NAT"],
    weapon: "quarterstaff",
    tools: { es: ["Útiles de herborista"], en: ["Herbalism Kit"], pt: ["Kit de Herbalismo"] },
    gear: {
      es: ["Vendas", "Frascos de ungüento", "Morral de hierbas"],
      en: ["Bandages", "Jars of salve", "Herb pouch"],
      pt: ["Ataduras", "Frascos de unguento", "Bornal de ervas"],
    },
    trait: {
      es: "Mano de curandera: estabiliza a un herido sin tirar Medicina.",
      en: "Healer's Touch: stabilizes a wounded creature without rolling Medicine.",
      pt: "Mão de Curandeira: estabiliza um ferido sem rolar Medicina.",
    },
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

const COMMON: Localized = { es: "Común", en: "Common", pt: "Comum" };

const SPECIES_LANGUAGE: Record<CivilianSpecies, Localized> = {
  human: { es: "una lengua regional", en: "a regional language", pt: "uma língua regional" },
  elf: { es: "Élfico", en: "Elvish", pt: "Élfico" },
  dwarf: { es: "Enano", en: "Dwarvish", pt: "Anão" },
  halfling: { es: "Mediano", en: "Halfling", pt: "Halfling" },
  gnome: { es: "Gnómico", en: "Gnomish", pt: "Gnômico" },
  orc: { es: "Orco", en: "Orc", pt: "Orc" },
  tiefling: { es: "Infernal", en: "Infernal", pt: "Infernal" },
  dragonborn: { es: "Dracónico", en: "Draconic", pt: "Dracônico" },
};

const TRADE_TRAIT: Localized = { es: "Oficio", en: "Trade", pt: "Ofício" };

const APPEARANCE: Record<Age, readonly Localized[]> = {
  young: [
    {
      es: "Manos inquietas y la ropa heredada de un hermano mayor.",
      en: "Restless hands and clothes handed down from an older sibling.",
      pt: "Mãos inquietas e roupas herdadas de um irmão mais velho.",
    },
    {
      es: "Mira todo con ganas de irse lejos.",
      en: "Looks at everything like someone itching to leave.",
      pt: "Olha tudo com vontade de ir para longe.",
    },
    {
      es: "Tiene una cicatriz nueva de la que habla con orgullo.",
      en: "Has a fresh scar and talks about it with pride.",
      pt: "Tem uma cicatriz nova da qual fala com orgulho.",
    },
  ],
  adult: [
    {
      es: "Hombros cansados y la mirada de quien hace cuentas.",
      en: "Tired shoulders and the look of someone always doing sums.",
      pt: "Ombros cansados e o olhar de quem vive fazendo contas.",
    },
    {
      es: "Ropa remendada con cuidado; las botas, impecables.",
      en: "Carefully patched clothes; spotless boots.",
      pt: "Roupa remendada com capricho; as botas, impecáveis.",
    },
    { es: "Huele siempre a su oficio.", en: "Always smells of their trade.", pt: "Tem sempre o cheiro do seu ofício." },
  ],
  elder: [
    {
      es: "Espalda curva, voz firme y una memoria temible.",
      en: "A bent back, a steady voice and a formidable memory.",
      pt: "Costas curvadas, voz firme e uma memória temível.",
    },
    {
      es: "Usa un bastón que no necesita.",
      en: "Carries a walking stick they don't need.",
      pt: "Usa uma bengala de que não precisa.",
    },
    {
      es: "Tiene más arrugas que historias, y muchas historias.",
      en: "More wrinkles than stories, and plenty of stories.",
      pt: "Tem mais rugas do que histórias, e muitas histórias.",
    },
  ],
};

const PERSONALITY: Record<Tone, readonly Localized[]> = {
  everyday: [
    {
      es: "Cumple con lo suyo y espera lo mismo de los demás.",
      en: "Does their part and expects the same from everyone else.",
      pt: "Faz a sua parte e espera o mesmo dos outros.",
    },
    {
      es: "Le gustan las rutinas y desconfía de las novedades.",
      en: "Likes routine and distrusts anything new.",
      pt: "Gosta de rotina e desconfia de novidades.",
    },
  ],
  quaint: [
    {
      es: "Tiene un apodo para cada cliente y un refrán para cada ocasión.",
      en: "Has a nickname for every customer and a saying for every occasion.",
      pt: "Tem um apelido para cada freguês e um ditado para cada ocasião.",
    },
    {
      es: "Colecciona cosas inútiles y las regala con ceremonia.",
      en: "Collects useless things and gives them away with great ceremony.",
      pt: "Coleciona coisas inúteis e as dá de presente com toda a cerimônia.",
    },
  ],
  grim: [
    {
      es: "Perdió a alguien hace poco y todavía no lo dice en voz alta.",
      en: "Lost someone recently and still won't say it out loud.",
      pt: "Perdeu alguém há pouco tempo e ainda não diz isso em voz alta.",
    },
    {
      es: "Debe dinero a la gente equivocada.",
      en: "Owes money to the wrong people.",
      pt: "Deve dinheiro às pessoas erradas.",
    },
  ],
  mysterious: [
    {
      es: "Sabe cosas que no debería saber y nunca explica cómo.",
      en: "Knows things they shouldn't and never explains how.",
      pt: "Sabe coisas que não deveria saber e nunca explica como.",
    },
    {
      es: "Desaparece una noche por luna y vuelve con barro en las botas.",
      en: "Vanishes one night every moon and comes back with mud on their boots.",
      pt: "Some uma noite a cada lua e volta com lama nas botas.",
    },
  ],
};

const ALIGNMENT_OPTIONS: Alignment[] = ["LG", "NG", "LN", "N", "CG", "CN"];

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function weaponIn(weapon: LocalizedWeapon, locale: Locale): PayloadWeapon {
  return typeof weapon === "string" ? weapon : { ...weapon, name: translate(weapon.name, locale) };
}

export function generateCivilianMock(request: CivilianRequest): GeneratedCivilian {
  const { locale } = request;
  // El idioma no entra en la semilla: el mismo pedido da el mismo civil en cualquier idioma.
  const rng = mulberry32(hash(JSON.stringify({ ...request, seed: undefined, locale: undefined })) ^ (request.seed ?? 0));
  const dice = new Dice(rng);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
  const t = (text: Localized) => translate(text, locale);

  const species = request.species ?? pick(SPECIES_OPTIONS);
  const profession = request.profession ?? pick(PROFESSIONS);
  const age = request.age ?? pick(AGES);
  const tone = request.tone ?? pick(TONES);
  const data = PROFESSION_DATA[profession];

  // Paso 1, la tool: 3d6 (gente común) repartidos con el atributo del oficio primero.
  // Los ancianos priorizan SAB sobre FUE.
  const priority: Ability[] = [data.ability, "CON", "WIS", "DEX", "CHA", "INT", "STR"];
  if (age === "elder") priority.splice(1, 0, "WIS");
  const ab = Dice.assign(dice.rollAbilityScores("3d6"), [...new Set(priority)]);

  // Paso 2, el "modelo": elecciones y narrativa. Ningún número calculado.
  const payload: CivilianPayload = {
    name: pick(NAMES[species]),
    species,
    bg: t(data.background),
    cls: "civilian",
    lvl: 1,
    abilities: ab,
    prof: [...data.prof],
    weapons: [weaponIn(data.weapon, locale)],
    ...(data.armor ? { armor: data.armor } : {}),
    tools: translate(data.tools, locale),
    langs: [t(COMMON), t(SPECIES_LANGUAGE[species])],
    gear: translate(data.gear, locale),
    traits: [{ name: t(TRADE_TRAIT), desc: t(data.label) }, traitFromLine(t(data.trait))],
    look: t(pick(APPEARANCE[age])),
    story: [request.description, t(pick(PERSONALITY[tone]))].filter(Boolean).join("\n\n"),
    align: pick(ALIGNMENT_OPTIONS),
    coins: { cp: dice.d(20) + 5, sp: dice.d(10), gp: dice.d(4) - 1 },
  };

  return { payload };
}
