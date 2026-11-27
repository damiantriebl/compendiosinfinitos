export const ATRIBUTOS = ["FUE", "DES", "CON", "INT", "SAB", "CAR"] as const;
export type Atributo = (typeof ATRIBUTOS)[number];

export const NOMBRES_ATRIBUTO: Record<Atributo, string> = {
  FUE: "Fuerza", DES: "Destreza", CON: "Constitución", INT: "Inteligencia", SAB: "Sabiduría", CAR: "Carisma",
};

/** Pericias con acrónimo de 3 letras. En la hoja: `${atributo.toLowerCase()}.${clave}`. */
export const PERICIAS = {
  ATL: { nombre: "Atletismo", atributo: "FUE", clave: "atletismo" },
  ACR: { nombre: "Acrobacias", atributo: "DES", clave: "acrobacias" },
  JDM: { nombre: "Juego de manos", atributo: "DES", clave: "juego_de_manos" },
  SIG: { nombre: "Sigilo", atributo: "DES", clave: "sigilo" },
  ARC: { nombre: "Conocimiento arcano", atributo: "INT", clave: "conocimiento_arcano" },
  HIS: { nombre: "Historia", atributo: "INT", clave: "historia" },
  INV: { nombre: "Investigación", atributo: "INT", clave: "investigacion" },
  NAT: { nombre: "Naturaleza", atributo: "INT", clave: "naturaleza" },
  REL: { nombre: "Religión", atributo: "INT", clave: "religion" },
  MED: { nombre: "Medicina", atributo: "SAB", clave: "medicina" },
  PER: { nombre: "Percepción", atributo: "SAB", clave: "percepcion" },
  PSP: { nombre: "Perspicacia", atributo: "SAB", clave: "perspicacia" },
  SUP: { nombre: "Supervivencia", atributo: "SAB", clave: "supervivencia" },
  TAN: { nombre: "Trato con animales", atributo: "SAB", clave: "trato_con_animales" },
  ENG: { nombre: "Engaño", atributo: "CAR", clave: "engano" },
  IPT: { nombre: "Interpretación", atributo: "CAR", clave: "interpretacion" },
  ITM: { nombre: "Intimidación", atributo: "CAR", clave: "intimidacion" },
  PSU: { nombre: "Persuasión", atributo: "CAR", clave: "persuasion" },
} as const satisfies Record<string, { nombre: string; atributo: Atributo; clave: string }>;
export type Pericia = keyof typeof PERICIAS;
export const LISTA_PERICIAS = Object.keys(PERICIAS) as Pericia[];

export const ALINEAMIENTOS = {
  LB: "Legal bueno", NB: "Neutral bueno", CB: "Caótico bueno",
  LN: "Legal neutral", N: "Neutral", CN: "Caótico neutral",
  LM: "Legal malvado", NM: "Neutral malvado", CM: "Caótico malvado",
  SA: "Sin alineamiento",
} as const;
export type Alineamiento = keyof typeof ALINEAMIENTOS;

/** Tamaño → nombre y dado de golpe de las criaturas de ese tamaño (bestiario). */
export const TAMANOS = {
  D: { nombre: "Diminuto", dado: 4 }, P: { nombre: "Pequeño", dado: 6 }, M: { nombre: "Mediano", dado: 8 },
  G: { nombre: "Grande", dado: 10 }, E: { nombre: "Enorme", dado: 12 }, GA: { nombre: "Gargantuesco", dado: 20 },
} as const;
export type Tamano = keyof typeof TAMANOS;

export type TipoDano =
  | "contundente" | "cortante" | "perforante" | "ácido" | "frío" | "fuego" | "fuerza"
  | "necrótico" | "psíquico" | "radiante" | "relámpago" | "trueno" | "veneno";
export type Propiedad = "sutil" | "ligera" | "arrojadiza" | "versátil" | "dos_manos" | "distancia" | "alcance" | "pesada";
export type CategoriaArma = "sencilla" | "marcial";
export interface DatosArma { categoria: CategoriaArma; dado: string; tipo: TipoDano; propiedades: readonly Propiedad[] }

const a = (categoria: CategoriaArma, dado: string, tipo: TipoDano, ...propiedades: Propiedad[]): DatosArma =>
  ({ categoria, dado, tipo, propiedades });

/** Armas del reglamento 2024 (subconjunto). Lo que no esté acá viaja como arma propia. */
export const ARMAS = {
  "Bastón": a("sencilla", "1d6", "contundente", "versátil"),
  "Daga": a("sencilla", "1d4", "perforante", "sutil", "ligera", "arrojadiza"),
  "Garrote": a("sencilla", "1d4", "contundente", "ligera"),
  "Gran clava": a("sencilla", "1d8", "contundente", "dos_manos"),
  "Hacha de mano": a("sencilla", "1d6", "cortante", "ligera", "arrojadiza"),
  "Hoz": a("sencilla", "1d4", "cortante", "ligera"),
  "Jabalina": a("sencilla", "1d6", "perforante", "arrojadiza"),
  "Lanza": a("sencilla", "1d6", "perforante", "arrojadiza", "versátil"),
  "Martillo ligero": a("sencilla", "1d4", "contundente", "ligera", "arrojadiza"),
  "Maza": a("sencilla", "1d6", "contundente"),
  "Arco corto": a("sencilla", "1d6", "perforante", "distancia", "dos_manos"),
  "Ballesta ligera": a("sencilla", "1d8", "perforante", "distancia", "dos_manos"),
  "Dardo": a("sencilla", "1d4", "perforante", "sutil", "arrojadiza"),
  "Honda": a("sencilla", "1d4", "contundente", "distancia"),
  "Alabarda": a("marcial", "1d10", "cortante", "pesada", "alcance", "dos_manos"),
  "Arco largo": a("marcial", "1d8", "perforante", "distancia", "pesada", "dos_manos"),
  "Cimitarra": a("marcial", "1d6", "cortante", "sutil", "ligera"),
  "Espada corta": a("marcial", "1d6", "perforante", "sutil", "ligera"),
  "Espada larga": a("marcial", "1d8", "cortante", "versátil"),
  "Estoque": a("marcial", "1d8", "perforante", "sutil"),
  "Gran hacha": a("marcial", "1d12", "cortante", "pesada", "dos_manos"),
  "Hacha de batalla": a("marcial", "1d8", "cortante", "versátil"),
  "Látigo": a("marcial", "1d4", "cortante", "sutil", "alcance"),
  "Mandoble": a("marcial", "2d6", "cortante", "pesada", "dos_manos"),
  "Mangual": a("marcial", "1d8", "contundente"),
  "Martillo de guerra": a("marcial", "1d8", "contundente", "versátil"),
} as const satisfies Record<string, DatosArma>;

export type TipoArmadura = "ligera" | "media" | "pesada";
export const ARMADURAS = {
  "Acolchada": { tipo: "ligera", ca: 11 }, "Cuero": { tipo: "ligera", ca: 11 },
  "Cuero tachonado": { tipo: "ligera", ca: 12 }, "Pieles": { tipo: "media", ca: 12 },
  "Camisote de mallas": { tipo: "media", ca: 13 }, "Cota de escamas": { tipo: "media", ca: 14 },
  "Coraza": { tipo: "media", ca: 14 }, "Media armadura": { tipo: "media", ca: 15 },
  "Cota de anillas": { tipo: "pesada", ca: 14 }, "Cota de mallas": { tipo: "pesada", ca: 16 },
  "Bandas": { tipo: "pesada", ca: 17 }, "Placas": { tipo: "pesada", ca: 18 },
} as const satisfies Record<string, { tipo: TipoArmadura; ca: number }>;

export interface DatosClase {
  dado: number;
  salvaciones: readonly Atributo[];
  armas: readonly CategoriaArma[];
  /** Marciales permitidas si tienen alguna de estas propiedades (Monje, Pícaro). */
  marcialesCon?: readonly Propiedad[];
  armaduras: readonly TipoArmadura[];
  escudos: boolean;
  /** Atributo de lanzamiento de conjuros. */
  aptitud?: Atributo;
  /** Defensa sin armadura: 10 + DES + este atributo (Bárbaro, Monje). */
  defensaSinArmadura?: Atributo;
  /** Orden en que la tool reparte las tiradas: la más alta al primero. */
  prioridad: readonly Atributo[];
}

const TODAS: readonly TipoArmadura[] = ["ligera", "media", "pesada"];
export const CLASES = {
  "Bárbaro": { dado: 12, salvaciones: ["FUE", "CON"], armas: ["sencilla", "marcial"], armaduras: ["ligera", "media"], escudos: true, defensaSinArmadura: "CON", prioridad: ["FUE", "CON", "DES", "SAB", "CAR", "INT"] },
  "Bardo": { dado: 8, salvaciones: ["DES", "CAR"], armas: ["sencilla"], armaduras: ["ligera"], escudos: false, aptitud: "CAR", prioridad: ["CAR", "DES", "CON", "SAB", "INT", "FUE"] },
  "Brujo": { dado: 8, salvaciones: ["SAB", "CAR"], armas: ["sencilla"], armaduras: ["ligera"], escudos: false, aptitud: "CAR", prioridad: ["CAR", "CON", "DES", "SAB", "INT", "FUE"] },
  "Clérigo": { dado: 8, salvaciones: ["SAB", "CAR"], armas: ["sencilla"], armaduras: ["ligera", "media"], escudos: true, aptitud: "SAB", prioridad: ["SAB", "CON", "FUE", "CAR", "DES", "INT"] },
  "Druida": { dado: 8, salvaciones: ["INT", "SAB"], armas: ["sencilla"], armaduras: ["ligera"], escudos: true, aptitud: "SAB", prioridad: ["SAB", "CON", "DES", "INT", "CAR", "FUE"] },
  "Explorador": { dado: 10, salvaciones: ["FUE", "DES"], armas: ["sencilla", "marcial"], armaduras: ["ligera", "media"], escudos: true, aptitud: "SAB", prioridad: ["DES", "SAB", "CON", "FUE", "INT", "CAR"] },
  "Guerrero": { dado: 10, salvaciones: ["FUE", "CON"], armas: ["sencilla", "marcial"], armaduras: TODAS, escudos: true, prioridad: ["FUE", "CON", "DES", "SAB", "CAR", "INT"] },
  "Hechicero": { dado: 6, salvaciones: ["CON", "CAR"], armas: ["sencilla"], armaduras: [], escudos: false, aptitud: "CAR", prioridad: ["CAR", "CON", "DES", "SAB", "INT", "FUE"] },
  "Mago": { dado: 6, salvaciones: ["INT", "SAB"], armas: ["sencilla"], armaduras: [], escudos: false, aptitud: "INT", prioridad: ["INT", "CON", "DES", "SAB", "CAR", "FUE"] },
  "Monje": { dado: 8, salvaciones: ["FUE", "DES"], armas: ["sencilla"], marcialesCon: ["ligera"], armaduras: [], escudos: false, defensaSinArmadura: "SAB", prioridad: ["DES", "SAB", "CON", "FUE", "INT", "CAR"] },
  "Paladín": { dado: 10, salvaciones: ["SAB", "CAR"], armas: ["sencilla", "marcial"], armaduras: TODAS, escudos: true, aptitud: "CAR", prioridad: ["FUE", "CAR", "CON", "SAB", "DES", "INT"] },
  "Pícaro": { dado: 8, salvaciones: ["DES", "INT"], armas: ["sencilla"], marcialesCon: ["sutil", "ligera"], armaduras: ["ligera"], escudos: false, prioridad: ["DES", "INT", "CON", "CAR", "SAB", "FUE"] },
  /** Gente común: sin salvaciones de clase, solo armas sencillas. */
  "Civil": { dado: 8, salvaciones: [], armas: ["sencilla"], armaduras: [], escudos: false, prioridad: ["CON", "SAB", "CAR", "DES", "FUE", "INT"] },
} as const satisfies Record<string, DatosClase>;
export type Clase = keyof typeof CLASES;

export interface DatosEspecie { tamano: Tamano; velocidad: number; vision?: number; rasgos: string }
export const ESPECIES = {
  "Aasimar": { tamano: "M", velocidad: 9, vision: 18, rasgos: "Resistencia celestial. Manos curativas. Portador de luz." },
  "Dracónido": { tamano: "M", velocidad: 9, vision: 18, rasgos: "Arma de aliento. Resistencia al daño de su linaje." },
  "Elfo": { tamano: "M", velocidad: 9, vision: 18, rasgos: "Linaje feérico. Sentidos agudos. Trance." },
  "Enano": { tamano: "M", velocidad: 9, vision: 36, rasgos: "Resistencia enana. Aguante enano. Afinidad con la piedra." },
  "Gnomo": { tamano: "P", velocidad: 9, vision: 18, rasgos: "Astucia gnoma. Linaje gnomo." },
  "Goliat": { tamano: "M", velocidad: 10.5, rasgos: "Ascendencia gigante. Complexión poderosa." },
  "Humano": { tamano: "M", velocidad: 9, rasgos: "Ingenioso. Hábil. Versátil." },
  "Mediano": { tamano: "P", velocidad: 9, rasgos: "Valiente. Agilidad mediana. Afortunado. Sigilo natural." },
  "Orco": { tamano: "M", velocidad: 9, vision: 36, rasgos: "Descarga de adrenalina. Aguante implacable." },
  "Tiefling": { tamano: "M", velocidad: 9, vision: 18, rasgos: "Legado infernal. Presencia de otro mundo." },
} as const satisfies Record<string, DatosEspecie>;
export type Especie = keyof typeof ESPECIES;
/** Para especies fuera de tabla (homebrew): se conserva el nombre y se usan estos valores. */
export const ESPECIE_GENERICA: DatosEspecie = { tamano: "M", velocidad: 9, rasgos: "" };

/** Valor de desafío → bonificador de competencia y PX. */
export const VD: Record<string, { competencia: number; px: number }> = Object.fromEntries(
  ([
    ["0", 2, 10], ["1/8", 2, 25], ["1/4", 2, 50], ["1/2", 2, 100], ["1", 2, 200], ["2", 2, 450], ["3", 2, 700],
    ["4", 2, 1100], ["5", 3, 1800], ["6", 3, 2300], ["7", 3, 2900], ["8", 3, 3900], ["9", 4, 5000], ["10", 4, 5900],
    ["11", 4, 7200], ["12", 4, 8400], ["13", 5, 10000], ["14", 5, 11500], ["15", 5, 13000], ["16", 5, 15000],
    ["17", 6, 18000], ["18", 6, 20000], ["19", 6, 22000], ["20", 6, 25000], ["21", 7, 33000], ["22", 7, 41000],
    ["23", 7, 50000], ["24", 7, 62000], ["25", 8, 75000], ["26", 8, 90000], ["27", 8, 105000], ["28", 8, 120000],
    ["29", 9, 135000], ["30", 9, 155000],
  ] as const).map(([vd, competencia, px]) => [vd, { competencia, px }]),
);
