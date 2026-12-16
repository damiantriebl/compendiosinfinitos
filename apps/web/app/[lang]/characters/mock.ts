/**
 * Generador de personajes de mentira. Simula el pipeline real en dos pasos:
 *   1. el código tira los atributos con semilla y los reparte (acá: `Dice` de @repo/rules);
 *   2. el "modelo" elige clase, competencias, equipo y narrativa (acá: tablas por oficio y por clase), en el
 *      idioma pedido.
 * La clase sale de la hoja, o de la descripción ("una exploradora de la frontera"), o es `civilian`. No elige
 * conjuros ni dotes: en la API salen por id del catálogo de la base, en un segundo paso del modelo.
 * Devuelve el JSON compacto (`CharacterPayload`): nada calculado. Lo calculado lo pone `Character.toSheetValues()`.
 * Es determinístico para una misma entrada + semilla (el idioma no cambia las tiradas ni las elecciones).
 *
 * El texto libre (trasfondo, equipo, herramientas, idiomas, rasgos, aspecto, historia) se escribe en el idioma
 * de la petición, como lo va a hacer el modelo real. Los nombres de las personas son iguales en los tres.
 *
 * El nivel de equipo suma equipo común y monedas, y el tesoro sale de las mismas tablas que usa la API (`rollLoot`),
 * con un generador aparte: cambiar el equipo o el largo de la historia no cambia quién es el personaje.
 */
import { translate, type Locale, type Localized } from "@repo/i18n";
import {
  CLASSES,
  Dice,
  findId,
  lootRecipe,
  mulberry32,
  POINT_BUY_ARRAY,
  rollLoot,
  traitFromLine,
  type Ability,
  type Alignment,
  type ArmorId,
  type CharacterPayload,
  type ClassId,
  type CustomWeaponPayload,
  type EquipmentLevel,
  type Skill,
  type WeaponId,
} from "@repo/rules";
import {
  AGES,
  PROFESSIONS,
  SPECIES_OPTIONS,
  TONES,
  type Age,
  type CharacterRequest,
  type CharacterSpecies,
  type Disposition,
  type GeneratedCharacter,
  isExtended,
  type Setting,
  type Profession,
  type Tone,
} from "./contract";

/** Arma de tabla (id), propia (`{ name, dice, dmg, props }`) o de la Forja (`{ forge }`, que el generador no usa). */
type PayloadWeapon = NonNullable<CharacterPayload["weapons"]>[number];

/** Arma de tabla (id) o propia con el nombre en los tres idiomas; se escribe en el idioma de la petición. */
type LocalizedWeapon = string | (Omit<CustomWeaponPayload, "name"> & { name: Localized });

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
    tools: { es: ["Suministros de calígrafo"], en: ["Calligrapher's Supplies"], pt: ["Suprimentos de Caligrafia"] },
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
    tools: { es: ["Suministros de calígrafo"], en: ["Calligrapher's Supplies"], pt: ["Suprimentos de Caligrafia"] },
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

const NAMES: Record<CharacterSpecies, string[]> = {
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

const SPECIES_LANGUAGE: Record<CharacterSpecies, Localized> = {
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
  comic: [
    {
      es: "Se ríe de sus propios chistes antes de terminarlos.",
      en: "Laughs at their own jokes before finishing them.",
      pt: "Ri das próprias piadas antes de terminá-las.",
    },
    {
      es: "Tropieza siempre con el mismo escalón y le echa la culpa a un duende.",
      en: "Always trips on the same step and blames a sprite.",
      pt: "Tropeça sempre no mesmo degrau e põe a culpa num duende.",
    },
  ],
  heroic: [
    {
      es: "Una vez se plantó frente a unos bandidos y no piensa dejar que lo olviden.",
      en: "Once stood up to a gang of bandits and won't let anyone forget it.",
      pt: "Uma vez enfrentou uns bandidos e não deixa ninguém esquecer.",
    },
    {
      es: "Defiende a los más débiles aunque le cueste caro.",
      en: "Stands up for the weak even when it costs them dearly.",
      pt: "Defende os mais fracos mesmo quando isso custa caro.",
    },
  ],
  tragic: [
    {
      es: "Prometió volver por alguien y llegó tarde.",
      en: "Promised to come back for someone and arrived too late.",
      pt: "Prometeu voltar por alguém e chegou tarde demais.",
    },
    {
      es: "Su familia cayó en desgracia por un error que nunca confesó.",
      en: "Their family fell from grace over a mistake they never confessed.",
      pt: "A família caiu em desgraça por um erro que nunca confessou.",
    },
  ],
  sinister: [
    {
      es: "Sonríe demasiado y anota quién le debe favores.",
      en: "Smiles too much and keeps a list of who owes them favors.",
      pt: "Sorri demais e anota quem lhe deve favores.",
    },
    {
      es: "En su sótano se oyen ruidos que no explica.",
      en: "Noises come from their cellar that they never explain.",
      pt: "Do porão vêm barulhos que nunca explica.",
    },
  ],
  whimsical: [
    {
      es: "Le habla a su gato como a un consejero de la corte.",
      en: "Talks to their cat as if it were a royal advisor.",
      pt: "Fala com o gato como se fosse um conselheiro da corte.",
    },
    {
      es: "Pinta caras en las piedras del camino para que nadie viaje solo.",
      en: "Paints faces on roadside stones so no one travels alone.",
      pt: "Pinta rostos nas pedras do caminho para que ninguém viaje sozinho.",
    },
  ],
  melancholic: [
    {
      es: "Canta en voz baja canciones de un pueblo que ya no existe.",
      en: "Quietly sings songs from a village that no longer exists.",
      pt: "Canta baixinho canções de uma aldeia que já não existe.",
    },
    {
      es: "Guarda una carta que nunca se animó a mandar.",
      en: "Keeps a letter they never dared to send.",
      pt: "Guarda uma carta que nunca teve coragem de enviar.",
    },
  ],
  gritty: [
    {
      es: "Sobrevivió a dos inviernos de hambre y no tira ni una miga.",
      en: "Survived two famine winters and never wastes a crumb.",
      pt: "Sobreviveu a dois invernos de fome e não desperdiça uma migalha.",
    },
    {
      es: "Tiene una cicatriz por cada deuda cobrada.",
      en: "Has a scar for every debt collected.",
      pt: "Tem uma cicatriz para cada dívida cobrada.",
    },
  ],
  warm: [
    {
      es: "Siempre hay un plato de sopa de más para quien llegue.",
      en: "There's always an extra bowl of soup for whoever shows up.",
      pt: "Sempre há um prato de sopa a mais para quem chegar.",
    },
    {
      es: "Se sabe el nombre de todos los chicos del barrio.",
      en: "Knows the name of every child in the neighborhood.",
      pt: "Sabe o nome de todas as crianças do bairro.",
    },
  ],
};

/** Una línea de historia por entorno elegido (si no eligieron, no se agrega nada). */
const SETTING_LINE: Record<Setting, Localized> = {
  village: {
    es: "Vive en una aldea donde todos se conocen y nadie guarda un secreto mucho tiempo.",
    en: "Lives in a village where everyone knows everyone and no secret lasts long.",
    pt: "Vive numa aldeia onde todos se conhecem e nenhum segredo dura muito.",
  },
  city: {
    es: "Se gana la vida entre el ruido de una gran ciudad, donde un favor vale más que una moneda.",
    en: "Makes a living amid the noise of a great city, where a favor is worth more than a coin.",
    pt: "Ganha a vida no barulho de uma grande cidade, onde um favor vale mais que uma moeda.",
  },
  port: {
    es: "Vive en un puerto y se entera de todo lo que llega con la marea.",
    en: "Lives in a port town and hears about everything the tide brings in.",
    pt: "Vive num porto e fica sabendo de tudo o que chega com a maré.",
  },
  road: {
    es: "Pasa la vida en el camino, de posta en posta, sin quedarse mucho en ningún lado.",
    en: "Spends life on the road, from waystation to waystation, never staying long.",
    pt: "Passa a vida na estrada, de posto em posto, sem ficar muito em lugar nenhum.",
  },
  frontier: {
    es: "Vive en la frontera, donde el último fuerte queda a dos días de marcha.",
    en: "Lives on the frontier, two days' march from the nearest fort.",
    pt: "Vive na fronteira, a dois dias de marcha do forte mais próximo.",
  },
  underworld: {
    es: "Se mueve por los bajos fondos y sabe qué puertas no hay que golpear.",
    en: "Moves through the underworld and knows which doors not to knock on.",
    pt: "Circula pelos submundos e sabe em quais portas não se deve bater.",
  },
};

/** Cómo recibe al grupo de aventureros. */
const DISPOSITION_LINE: Record<Disposition, Localized> = {
  friendly: {
    es: "Con los aventureros es amable: los recibe con una sonrisa y un vaso de algo.",
    en: "Is friendly with adventurers: greets them with a smile and a drink.",
    pt: "É amável com aventureiros: recebe-os com um sorriso e uma bebida.",
  },
  helpful: {
    es: "Ayuda al grupo de buena gana, siempre que no lo metan en problemas.",
    en: "Gladly helps the party, as long as it doesn't get them into trouble.",
    pt: "Ajuda o grupo de bom grado, desde que não o metam em encrenca.",
  },
  wary: {
    es: "Desconfía de los forasteros armados y mide cada palabra delante del grupo.",
    en: "Distrusts armed strangers and weighs every word in front of the party.",
    pt: "Desconfia de forasteiros armados e mede cada palavra diante do grupo.",
  },
  indifferent: {
    es: "Le dan igual los aventureros mientras no le hagan perder el día.",
    en: "Couldn't care less about adventurers as long as they don't waste their day.",
    pt: "Pouco se importa com aventureiros, desde que não o façam perder o dia.",
  },
  greedy: {
    es: "Ve al grupo como una bolsa de monedas con patas: todo tiene precio.",
    en: "Sees the party as a purse with legs: everything has a price.",
    pt: "Vê o grupo como uma bolsa de moedas com pernas: tudo tem preço.",
  },
  hostile: {
    es: "No quiere aventureros cerca: la última vez que pasaron, algo se quemó.",
    en: "Wants no adventurers around: the last time some came through, something burned down.",
    pt: "Não quer aventureiros por perto: da última vez que passaram, algo pegou fogo.",
  },
};

const ALIGNMENT_OPTIONS: Alignment[] = ["LG", "NG", "LN", "N", "CG", "CN"];

/** Lo que suma cada nivel de equipo al de partida. El modelo real lo elige según la clase. */
const EXTRA_GEAR: Record<EquipmentLevel, Localized<string[]>> = {
  basic: { es: [], en: [], pt: [] },
  intermediate: {
    es: ["Raciones (5 días)", "Antorchas (5)", "Kit de curandero"],
    en: ["Rations (5 days)", "Torches (5)", "Healer's Kit"],
    pt: ["Rações (5 dias)", "Tochas (5)", "Kit de Curandeiro"],
  },
  full: {
    es: ["Raciones (10 días)", "Antorchas (10)", "Kit de curandero", "Cuerda de cáñamo (15 m)", "Tienda de campaña"],
    en: ["Rations (10 days)", "Torches (10)", "Healer's Kit", "Hempen Rope (50 ft)", "Tent"],
    pt: ["Rações (10 dias)", "Tochas (10)", "Kit de Curandeiro", "Corda de Cânhamo (15 m)", "Barraca"],
  },
};

/** Títulos de la historia larga (hoja 3), en Markdown. */
const CHRONICLE_HEADINGS = {
  origins: { es: "Origen", en: "Origins", pt: "Origem" },
  today: { es: "Hoy", en: "Today", pt: "Hoje" },
} satisfies Record<string, Localized>;

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function weaponIn(weapon: LocalizedWeapon, locale: Locale): PayloadWeapon {
  return typeof weapon === "string" ? weapon : { ...weapon, name: translate(weapon.name, locale) };
}

type AdventurerClass = Exclude<ClassId, "civilian">;

/** Equipo de partida de cada clase de aventurero. El oficio sigue aportando trasfondo, herramientas y equipo. */
const CLASS_KIT: Record<AdventurerClass, { weapon: WeaponId; armor?: ArmorId; shield?: boolean }> = {
  barbarian: { weapon: "greataxe" },
  bard: { weapon: "rapier", armor: "leather" },
  cleric: { weapon: "mace", armor: "chain_shirt", shield: true },
  druid: { weapon: "quarterstaff", armor: "leather", shield: true },
  fighter: { weapon: "longsword", armor: "chain_mail", shield: true },
  monk: { weapon: "quarterstaff" },
  paladin: { weapon: "longsword", armor: "chain_mail", shield: true },
  ranger: { weapon: "longbow", armor: "leather" },
  rogue: { weapon: "shortsword", armor: "leather" },
  sorcerer: { weapon: "dagger" },
  warlock: { weapon: "dagger", armor: "leather" },
  wizard: { weapon: "quarterstaff" },
};

/**
 * Formas de una palabra para reconocer la clase en femenino: "exploradora" → "explorador", "maga" → "mago",
 * "monja" → "monje". Los plurales no se tocan, para que "desconfía de los magos" no arme un mago.
 */
function wordForms(word: string): string[] {
  if (!word.endsWith("a")) return [word];
  const stem = word.slice(0, -1);
  return [word, `${stem}o`, `${stem}e`, stem];
}

/**
 * La clase del personaje: la que el usuario ya escribió en la hoja ("Guerrero 3 / Mago 2" → la primera); si no,
 * la que nombra la descripción ("una druida del bosque"); si no, `civilian` (gente común).
 */
function resolveClass({ sheet, description, locale }: CharacterRequest): ClassId {
  const written = typeof sheet?.class === "string" ? sheet.class.split("/")[0]!.replace(/\d+/g, "").trim() : "";
  const fromSheet = written ? findId(CLASSES, written, locale) : undefined;
  if (fromSheet) return fromSheet;
  const words = (description ?? "").toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length >= 3);
  for (const word of words) {
    for (const form of wordForms(word)) {
      const id = findId(CLASSES, form, locale);
      if (id) return id;
    }
  }
  return "civilian";
}

/** El nivel que ya está en la hoja; si no, 1 para gente común y de 1 a 5 para aventureros. */
function resolveLevel({ sheet }: CharacterRequest, cls: ClassId, dice: Dice): number {
  const written = Number.parseInt(String(sheet?.level ?? ""), 10);
  if (written >= 1 && written <= 20) return written;
  return cls === "civilian" ? 1 : dice.d(5);
}

export function generateCharacterMock(request: CharacterRequest): GeneratedCharacter {
  const { locale } = request;
  const equipment = request.equipment ?? "basic";
  const backstory = request.backstory ?? "medium";
  // El idioma, el equipo, el largo y el método de puntuaciones no entran en la semilla: el mismo pedido da el mismo personaje con cualquiera.
  const base =
    hash(JSON.stringify({ ...request, seed: undefined, locale: undefined, equipment: undefined, backstory: undefined, scoring: undefined })) ^
    (request.seed ?? 0);
  const rng = mulberry32(base);
  const dice = new Dice(rng);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
  const t = (text: Localized) => translate(text, locale);

  const species = request.species ?? pick(SPECIES_OPTIONS);
  const profession = request.profession ?? pick(PROFESSIONS);
  const age = request.age ?? pick(AGES);
  // Una frase de personalidad por tono elegido; si no eligieron ninguno, uno al azar.
  const tones = request.tones?.length ? request.tones : [pick(TONES)];
  const data = PROFESSION_DATA[profession];
  const cls = resolveClass(request);
  const kit = cls === "civilian" ? undefined : CLASS_KIT[cls];

  // Paso 1, la tool. Gente común: 3d6 con el atributo del oficio primero. Aventureros: 4d6 descartando el menor,
  // con la prioridad de su clase. Los ancianos priorizan SAB.
  const priority: Ability[] = kit ? [...CLASSES[cls].priority] : [data.ability, "CON", "WIS", "DEX", "CHA", "INT", "STR"];
  if (age === "elder") priority.splice(1, 0, "WIS");
  // Heroico y por puntos (para todos, también la gente común) no tocan `rng`: el resto del personaje sale igual.
  const scoring = request.scoring ?? "standard";
  const standard = dice.rollAbilityScores(kit ? "4d6" : "3d6");
  const rolls =
    scoring === "points"
      ? [...POINT_BUY_ARRAY]
      : scoring === "heroic"
        ? new Dice(mulberry32((base ^ 0x85ebca6b) >>> 0)).rollAbilityScores("heroic")
        : standard;
  const ab = Dice.assign(rolls, [...new Set(priority)]);
  const lvl = resolveLevel(request, cls, dice);
  const professionWeapon = weaponIn(data.weapon, locale);

  // Paso 2, el "modelo": elecciones y narrativa. Ningún número calculado.
  // Las elecciones al azar van en el mismo orden que antes de que existieran el equipo y el largo de la historia.
  const name = pick(NAMES[species]);
  const look = t(pick(APPEARANCE[age]));
  const personality = tones.map((tone) => t(pick(PERSONALITY[tone]))).join(" ");
  const place = [request.setting && t(SETTING_LINE[request.setting]), request.disposition && t(DISPOSITION_LINE[request.disposition])]
    .filter(Boolean)
    .join(" ");
  const payload: CharacterPayload = {
    name,
    species,
    bg: t(data.background),
    cls,
    lvl,
    abilities: ab,
    scoring,
    prof: [...data.prof],
    weapons: kit && kit.weapon !== professionWeapon ? [kit.weapon, professionWeapon] : [professionWeapon],
    ...((kit?.armor ?? data.armor) ? { armor: kit?.armor ?? data.armor } : {}),
    ...(kit?.shield ? { shield: true } : {}),
    tools: translate(data.tools, locale),
    langs: [t(COMMON), t(SPECIES_LANGUAGE[species])],
    gear: translate(data.gear, locale),
    traits: [{ name: t(TRADE_TRAIT), desc: t(data.label) }, traitFromLine(t(data.trait))],
    look,
    // Corta: el pedido y la personalidad. Larga: lo mismo como resumen, y la historia entera en la hoja 3.
    story: [request.description, personality, backstory === "medium" && place].filter(Boolean).join("\n\n"),
    align: pick(ALIGNMENT_OPTIONS),
    coins: { cp: dice.d(20) + 5, sp: dice.d(10), gp: dice.d(4) - 1 },
  };
  if (backstory === "long") {
    const origins = [request.description, request.setting && t(SETTING_LINE[request.setting])].filter(Boolean).join(" ");
    payload.chronicle = [
      `### ${t(CHRONICLE_HEADINGS.origins)}`,
      `**${name}**. ${origins || look}`,
      `### ${t(CHRONICLE_HEADINGS.today)}`,
      [personality, request.disposition && t(DISPOSITION_LINE[request.disposition])].filter(Boolean).join(" "),
    ].join("\n\n");
  }
  return { payload: outfit(payload, { equipment, extended: isExtended(equipment, backstory), dice, rng: mulberry32((base ^ 0x9e3779b9) >>> 0), locale }) };
}

/**
 * El equipo según el nivel elegido: equipo común y monedas de más, y el tesoro tirado en las tablas. Si la hoja es
 * extensa, el tesoro va a sus campos (hoja 3); si no, al final del equipo.
 */
function outfit(
  payload: CharacterPayload,
  { equipment, extended, dice, rng, locale }: { equipment: EquipmentLevel; extended: boolean; dice: Dice; rng: () => number; locale: Locale },
): CharacterPayload {
  const level = payload.lvl ?? 1;
  const gear = [...(payload.gear ?? []), ...translate(EXTRA_GEAR[equipment], locale)];
  const coins = { ...payload.coins };
  if (equipment === "intermediate") coins.gp = (coins.gp ?? 0) * 2 + 5;
  // Full: decenas de po en nivel 1, cientos en el 5, miles desde el 11 (como pide el prompt de la API).
  if (equipment === "full") coins.gp = 10 * level * level + dice.d(20);
  const loot = rollLoot(lootRecipe(equipment, level), rng, locale);
  if (!extended) return { ...payload, gear: [...gear, ...loot.item, ...loot.potion, ...loot.scroll], coins };
  return {
    ...payload,
    gear,
    coins,
    ...(loot.item.length ? { items: loot.item } : {}),
    ...(loot.potion.length ? { potions: loot.potion } : {}),
    ...(loot.scroll.length ? { scrolls: loot.scroll } : {}),
  };
}
