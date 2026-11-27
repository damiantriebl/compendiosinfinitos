/**
 * Generador de civiles de mentira. Simula el pipeline real en dos pasos:
 *   1. la "tool" de dados tira los atributos y los reparte (acá: `Dados` de @repo/reglas);
 *   2. el "modelo" elige competencias, equipo y narrativa (acá: tablas por oficio).
 * Devuelve el JSON compacto (`FichaCivilApi`): nada calculado. Lo calculado lo pone `FichaCivil.aHoja()`.
 * Es determinístico para una misma entrada + semilla.
 */
import { Dados, mulberry32, type Alineamiento, type ArmaPropiaApi, type Atributo, type FichaCivilApi, type Pericia } from "@repo/reglas";
import { EDADES, ESPECIES, OFICIOS, TONOS, type CivilGenerado, type EntradaCivil, type Especie, type Oficio } from "./contrato";

interface DatosOficio {
  trasfondo: string;
  /** Atributo que la tool prioriza al repartir las tiradas. */
  atributo: Atributo;
  comp: [Pericia, Pericia];
  arm: string | ArmaPropiaApi;
  armd?: string;
  her: string[];
  equ: string[];
  ras: string;
}

const OFICIO: Record<Oficio, DatosOficio> = {
  Herrería: {
    trasfondo: "Artesano",
    atributo: "FUE",
    comp: ["ATL", "INV"],
    arm: "Martillo ligero",
    her: ["Herramientas de herrero"],
    equ: ["Mandil de cuero", "Tenazas", "Saco de clavos"],
    ras: "Ojo de forja: tasa a simple vista el valor y la calidad de cualquier objeto de metal.",
  },
  Posada: {
    trasfondo: "Mercader",
    atributo: "CAR",
    comp: ["PSP", "PSU"],
    arm: { n: "Cuchillo de cocina", dd: "1d4", td: "perforante", p: ["sutil", "ligera"] },
    her: ["Utensilios de cocinero"],
    equ: ["Delantal", "Llavero de la posada", "Libro de cuentas", "Odre de vino"],
    ras: "Oídos de barra: sabe qué forastero llegó, cuándo y con quién habló.",
  },
  Guardia: {
    trasfondo: "Soldado",
    atributo: "FUE",
    comp: ["ATL", "ITM"],
    arm: "Lanza",
    armd: "Acolchada",
    her: ["Juego de dados"],
    equ: ["Farol", "Silbato", "Insignia de la ronda"],
    ras: "Ronda nocturna: conoce cada callejón, portón y atajo de su barrio.",
  },
  Granja: {
    trasfondo: "Granjero",
    atributo: "CON",
    comp: ["TAN", "NAT"],
    arm: "Hoz",
    her: ["Herramientas de carpintero"],
    equ: ["Sombrero de paja", "Saco de semillas", "Cuerda de cáñamo"],
    ras: "Tiempo de cosecha: predice el clima del día siguiente mirando el cielo.",
  },
  Comercio: {
    trasfondo: "Mercader",
    atributo: "CAR",
    comp: ["PSU", "PSP"],
    arm: "Daga",
    her: ["Herramientas de navegante"],
    equ: ["Balanza", "Pesas", "Ábaco", "Carta de crédito de un gremio"],
    ras: "Regateo: consigue un descuento justo en casi cualquier mercado.",
  },
  Templo: {
    trasfondo: "Acólito",
    atributo: "SAB",
    comp: ["REL", "PSP"],
    arm: "Bastón",
    her: ["Útiles de caligrafía"],
    equ: ["Hábito", "Símbolo sagrado de madera", "Incienso", "Libro de oraciones"],
    ras: "Refugio de fe: el templo de su orden le da techo y comida.",
  },
  Escribanía: {
    trasfondo: "Escriba",
    atributo: "INT",
    comp: ["INV", "HIS"],
    arm: "Daga",
    her: ["Útiles de caligrafía"],
    equ: ["Pluma", "Tinta", "Pergaminos", "Sello de lacre"],
    ras: "Letra fina: falsifica o reconoce firmas y documentos oficiales.",
  },
  Puerto: {
    trasfondo: "Marinero",
    atributo: "DES",
    comp: ["ACR", "PER"],
    arm: "Garrote",
    her: ["Herramientas de navegante"],
    equ: ["Cuerda de seda", "Gancho de estiba", "Pipa", "Amuleto de la marea"],
    ras: "Pasaje: consigue lugar en un barco a cambio de trabajo a bordo.",
  },
  Juglaría: {
    trasfondo: "Artista ambulante",
    atributo: "CAR",
    comp: ["IPT", "JDM"],
    arm: "Daga",
    her: ["Laúd"],
    equ: ["Ropa vistosa", "Cancionero", "Máscara de feria"],
    ras: "A la gorra: con una función en la plaza paga cena y cama para la noche.",
  },
  Curandería: {
    trasfondo: "Ermitaño",
    atributo: "SAB",
    comp: ["MED", "NAT"],
    arm: "Bastón",
    her: ["Útiles de herborista"],
    equ: ["Vendas", "Frascos de ungüento", "Morral de hierbas"],
    ras: "Mano de curandera: estabiliza a un herido sin tirar Medicina.",
  },
};

const NOMBRES: Record<Especie, string[]> = {
  Humano: ["Marta Ollero", "Bruno Cañas", "Inés de Valdeluz", "Tomás Herrera", "Lucía Bermejo", "Ramiro Soto"],
  Elfo: ["Ilvaren Sauce", "Thaelis Brumaverde", "Naeris Alba", "Aelar Hojarasca"],
  Enano: ["Brunhilda Yunquefirme", "Thorgrim Barbagris", "Dagna Picoroca", "Orsik Martilloviejo"],
  Mediano: ["Rosalba Pieligero", "Milo Buenamesa", "Pipa Colinaverde", "Lindo Mantequero"],
  Gnomo: ["Nimbra Engranaje", "Fizz Tornillo", "Orla Chispazo", "Bimpo Relojero"],
  Orco: ["Grasha Dientefrío", "Murok Puñoancho", "Shura Cenizas", "Dench Medialuna"],
  Tiefling: ["Penitencia", "Cenicienta Morra", "Lástima Orbe", "Silencio Vadeo"],
  Dracónido: ["Arjhan Escamacobre", "Sora Ventisca", "Kriv Brasa", "Nala Escarcha"],
};

const IDIOMA_ESPECIE: Record<Especie, string> = {
  Humano: "una lengua regional",
  Elfo: "Élfico",
  Enano: "Enano",
  Mediano: "Mediano",
  Gnomo: "Gnómico",
  Orco: "Orco",
  Tiefling: "Infernal",
  Dracónido: "Dracónico",
};

const ASPECTO = {
  Joven: ["Manos inquietas y la ropa heredada de un hermano mayor.", "Mira todo con ganas de irse lejos.", "Tiene una cicatriz nueva de la que habla con orgullo."],
  Adulto: ["Hombros cansados y la mirada de quien hace cuentas.", "Ropa remendada con cuidado; las botas, impecables.", "Huele siempre a su oficio."],
  Anciano: ["Espalda curva, voz firme y una memoria temible.", "Usa un bastón que no necesita.", "Tiene más arrugas que historias, y muchas historias."],
} as const;

const PERSONALIDAD = {
  Cotidiano: ["Cumple con lo suyo y espera lo mismo de los demás.", "Le gustan las rutinas y desconfía de las novedades."],
  Pintoresco: ["Tiene un apodo para cada cliente y un refrán para cada ocasión.", "Colecciona cosas inútiles y las regala con ceremonia."],
  Sombrío: ["Perdió a alguien hace poco y todavía no lo dice en voz alta.", "Debe dinero a la gente equivocada."],
  Misterioso: ["Sabe cosas que no debería saber y nunca explica cómo.", "Desaparece una noche por luna y vuelve con barro en las botas."],
} as const;

const ALINEAMIENTOS: Alineamiento[] = ["LB", "NB", "LN", "N", "CB", "CN"];

function hash(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function generarCivilMock(entrada: EntradaCivil): CivilGenerado {
  const azar = mulberry32(hash(JSON.stringify({ ...entrada, semilla: undefined })) ^ (entrada.semilla ?? 0));
  const dados = new Dados(azar);
  const elegir = <T,>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)]!;

  const especie = entrada.especie ?? elegir(ESPECIES);
  const oficio = entrada.oficio ?? elegir(OFICIOS);
  const edad = entrada.edad ?? elegir(EDADES);
  const tono = entrada.tono ?? elegir(TONOS);
  const datos = OFICIO[oficio];

  // Paso 1, la tool: 3d6 (gente común) repartidos con el atributo del oficio primero.
  // Los ancianos priorizan SAB sobre FUE.
  const prioridad: Atributo[] = [datos.atributo, "CON", "SAB", "DES", "CAR", "INT", "FUE"];
  if (edad === "Anciano") prioridad.splice(1, 0, "SAB");
  const atr = Dados.asignar(dados.tiradaDeAtributos("3d6"), [...new Set(prioridad)]);

  // Paso 2, el "modelo": elecciones y narrativa. Ningún número calculado.
  const ficha: FichaCivilApi = {
    nom: elegir(NOMBRES[especie]),
    esp: especie,
    tra: datos.trasfondo,
    cla: "Civil",
    niv: 1,
    atr,
    comp: [...datos.comp],
    arm: [datos.arm],
    ...(datos.armd ? { armd: datos.armd } : {}),
    her: datos.her,
    idi: ["Común", IDIOMA_ESPECIE[especie]],
    equ: datos.equ,
    ras: `Oficio: ${oficio}. ${datos.ras}`,
    asp: elegir(ASPECTO[edad]),
    his: [entrada.descripcion, elegir(PERSONALIDAD[tono])].filter(Boolean).join("\n\n"),
    ali: elegir(ALINEAMIENTOS),
    mon: { pc: dados.d(20) + 5, pp: dados.d(10), po: dados.d(4) - 1 },
  };

  return { ficha, resumen: `${ficha.nom} · ${especie.toLowerCase()}, ${oficio.toLowerCase()}, ${edad.toLowerCase()}` };
}
