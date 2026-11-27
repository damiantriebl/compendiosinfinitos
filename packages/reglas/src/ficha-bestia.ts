import { Ficha, type Atributos, type FichaBaseApi } from "./ficha";
import { conSigno, entero, leerAlineamiento, leerDados, leerListaAtributos, leerTamano, lista, objeto, promedio, texto } from "./normalizar";
import { ALINEAMIENTOS, ATRIBUTOS, TAMANOS, VD, type Alineamiento, type Atributo, type Pericia, type Tamano, type TipoDano } from "./tablas";

export const VELOCIDADES = { cam: "", vol: "volar", nad: "nadar", tre: "trepar", exc: "excavar" } as const;
export const SENTIDOS = { vo: "Visión en la oscuridad", cie: "Visión ciega", vv: "Visión verdadera", sis: "Sentido sísmico" } as const;
type ClaveVelocidad = keyof typeof VELOCIDADES;
type ClaveSentido = keyof typeof SENTIDOS;

export interface RasgoApi { n: string; d: string }

/** Acción. Si trae `dd`, es un ataque: bonificador y daño se calculan. Si no, es solo texto (Multiataque…). */
export interface AccionApi {
  n: string;
  /** "cac" cuerpo a cuerpo (por defecto) o "dist" a distancia. */
  t?: "cac" | "dist";
  /** Atributo del ataque. Por defecto FUE (cac) o DES (dist). */
  a?: Atributo;
  dd?: string;
  td?: TipoDano;
  alc?: string;
  d?: string;
}

export interface FichaBestiaApi extends FichaBaseApi {
  nom: string;
  tam: Tamano;
  /** Tipo de criatura: Bestia, Dragón, No muerto, … */
  tip: string;
  ali?: Alineamiento;
  /** Valor de desafío: "1/4", "5". De acá salen competencia y PX. */
  vd: string;
  /** La CA de una bestia no se deduce (armadura natural): viaja. `can` es la nota ("armadura natural"). */
  ca: number;
  can?: string;
  /** Cantidad de dados de golpe. El dado sale del tamaño y el bono de CON. */
  dg: number;
  vel?: Partial<Record<ClaveVelocidad, number>>;
  sen?: Partial<Record<ClaveSentido, number>>;
  /** Las bestias eligen salvaciones: viajan (en civiles salen de la clase). */
  sal?: Atributo[];
  idi?: string[];
  res?: string[];
  inm?: string[];
  vul?: string[];
  /** Inmunidad a condiciones. */
  inc?: string[];
  ras?: RasgoApi[];
  acc?: AccionApi[];
  rea?: RasgoApi[];
  leg?: RasgoApi[];
  des?: string;
}

export interface AccionResuelta { nombre: string; texto: string }

/** Bloque de estadísticas listo para mostrar. Todo string, todo calculado. */
export interface BloqueBestia {
  nombre: string;
  linea: string;
  ca: string;
  pg: string;
  iniciativa: string;
  velocidad: string;
  atributos: Record<Atributo, { puntuacion: number; mod: string; salvacion: string }>;
  pericias: string;
  sentidos: string;
  idiomas: string;
  resistencias?: string;
  inmunidades?: string;
  vulnerabilidades?: string;
  vd: string;
  rasgos: AccionResuelta[];
  acciones: AccionResuelta[];
  reacciones: AccionResuelta[];
  legendarias: AccionResuelta[];
  descripcion?: string;
}

interface DatosFichaBestia {
  atributos: Atributos;
  competencias: Pericia[];
  maestrias: Pericia[];
  nombre: string;
  tamano: Tamano;
  tipo: string;
  alineamiento: Alineamiento;
  vd: string;
  ca: number;
  caNota?: string;
  dadosDeGolpe: number;
  velocidades: Partial<Record<ClaveVelocidad, number>>;
  sentidos: Partial<Record<ClaveSentido, number>>;
  salvaciones: Atributo[];
  idiomas: string[];
  resistencias: string[];
  inmunidades: string[];
  vulnerabilidades: string[];
  inmunidadCondiciones: string[];
  rasgos: RasgoApi[];
  acciones: AccionApi[];
  reacciones: RasgoApi[];
  legendarias: RasgoApi[];
  descripcion?: string;
}

const metros = (n: number) => `${String(n).replace(".", ",")} m`;

export class FichaBestia extends Ficha {
  readonly nombre: string;
  readonly tamano: Tamano;
  readonly tipo: string;
  readonly alineamiento: Alineamiento;
  readonly vd: string;
  readonly caBase: number;
  readonly caNota?: string;
  readonly cantidadDadosDeGolpe: number;
  readonly velocidades: Readonly<Partial<Record<ClaveVelocidad, number>>>;
  readonly sentidos: Readonly<Partial<Record<ClaveSentido, number>>>;
  readonly salvaciones: ReadonlySet<Atributo>;
  readonly idiomas: readonly string[];
  readonly resistencias: readonly string[];
  readonly inmunidades: readonly string[];
  readonly vulnerabilidades: readonly string[];
  readonly inmunidadCondiciones: readonly string[];
  readonly rasgos: readonly RasgoApi[];
  readonly acciones: readonly AccionApi[];
  readonly reacciones: readonly RasgoApi[];
  readonly legendarias: readonly RasgoApi[];
  readonly descripcion?: string;

  private constructor(d: DatosFichaBestia, avisos: string[]) {
    super(d.atributos, d.competencias, d.maestrias, avisos);
    this.nombre = d.nombre;
    this.tamano = d.tamano;
    this.tipo = d.tipo;
    this.alineamiento = d.alineamiento;
    this.vd = d.vd;
    this.caBase = d.ca;
    this.caNota = d.caNota;
    this.cantidadDadosDeGolpe = d.dadosDeGolpe;
    this.velocidades = d.velocidades;
    this.sentidos = d.sentidos;
    this.salvaciones = new Set(d.salvaciones);
    this.idiomas = d.idiomas;
    this.resistencias = d.resistencias;
    this.inmunidades = d.inmunidades;
    this.vulnerabilidades = d.vulnerabilidades;
    this.inmunidadCondiciones = d.inmunidadCondiciones;
    this.rasgos = d.rasgos;
    this.acciones = d.acciones;
    this.reacciones = d.reacciones;
    this.legendarias = d.legendarias;
    this.descripcion = d.descripcion;
  }

  // ── Entrada ─────────────────────────────────────────────

  static desdeApi(raw: unknown): FichaBestia {
    const o = objeto(raw);
    const avisos: string[] = [];
    const base = Ficha.leerBase(o, avisos);

    const tamano = leerTamano(o.tam) ?? "M";
    if (!leerTamano(o.tam)) avisos.push(`tam: «${String(o.tam)}» desconocido; queda M.`);

    const vd = FichaBestia.leerVd(o.vd, avisos);
    const numeros = <K extends string>(raw: unknown, claves: readonly K[], campo: string) => {
      const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return Object.fromEntries(
        claves.filter((k) => r[k] != null).map((k) => [k, entero(r[k], 0, 300, 0, `${campo}.${k}`, avisos)]),
      ) as Partial<Record<K, number>>;
    };
    const rasgos = (raw: unknown, campo: string): RasgoApi[] =>
      (Array.isArray(raw) ? raw : []).flatMap((x) => {
        const n = texto((x as RasgoApi)?.n, 60);
        const d = texto((x as RasgoApi)?.d);
        if (n && d) return [{ n, d }];
        avisos.push(`${campo}: rasgo sin nombre o descripción; se descarta.`);
        return [];
      });
    const acciones = (Array.isArray(o.acc) ? o.acc : []).flatMap((x): AccionApi[] => {
      const a = x as Partial<AccionApi>;
      const n = texto(a?.n, 60);
      if (!n) return (avisos.push("acc: acción sin nombre; se descarta."), []);
      if (a.dd != null && !leerDados(a.dd)) avisos.push(`acc.${n}: dados «${String(a.dd)}» inválidos; queda solo el texto.`);
      return [{
        n,
        t: a.t === "dist" ? "dist" : "cac",
        a: a.a && (ATRIBUTOS as readonly string[]).includes(a.a) ? a.a : undefined,
        dd: leerDados(a.dd) ? a.dd : undefined,
        td: a.td,
        alc: texto(a.alc, 30),
        d: texto(a.d),
      }];
    });

    const ali = leerAlineamiento(o.ali) ?? "SA";

    return new FichaBestia(
      {
        ...base,
        nombre: texto(o.nom, 80) ?? "Criatura sin nombre",
        tamano,
        tipo: texto(o.tip, 40) ?? "Monstruosidad",
        alineamiento: ali,
        vd,
        ca: entero(o.ca, 1, 30, 10, "ca", avisos),
        caNota: texto(o.can, 40),
        dadosDeGolpe: entero(o.dg, 1, 99, 1, "dg", avisos),
        velocidades: { cam: 9, ...numeros(o.vel, Object.keys(VELOCIDADES) as ClaveVelocidad[], "vel") },
        sentidos: numeros(o.sen, Object.keys(SENTIDOS) as ClaveSentido[], "sen"),
        salvaciones: leerListaAtributos(o.sal, "sal", avisos),
        idiomas: lista(o.idi),
        resistencias: lista(o.res),
        inmunidades: lista(o.inm),
        vulnerabilidades: lista(o.vul),
        inmunidadCondiciones: lista(o.inc),
        rasgos: rasgos(o.ras, "ras"),
        acciones,
        reacciones: rasgos(o.rea, "rea"),
        legendarias: rasgos(o.leg, "leg"),
        descripcion: texto(o.des),
      },
      avisos,
    );
  }

  private static leerVd(raw: unknown, avisos: string[]): string {
    const fracciones: Record<string, string> = { "0.125": "1/8", "0.25": "1/4", "0.5": "1/2" };
    const s = typeof raw === "number" ? (fracciones[String(raw)] ?? String(raw)) : typeof raw === "string" ? raw.trim() : "";
    if (s in VD) return s;
    avisos.push(`vd: «${String(raw)}» inválido; queda 0.`);
    return "0";
  }

  // ── Reglas ──────────────────────────────────────────────

  get bonifCompetencia(): number {
    return VD[this.vd]!.competencia;
  }

  get px(): number {
    return VD[this.vd]!.px;
  }

  get salvacionesCompetentes(): ReadonlySet<Atributo> {
    return this.salvaciones;
  }

  get dadoDeGolpe(): number {
    return TAMANOS[this.tamano].dado;
  }

  /** PG promedio y fórmula: "45 (6d10 + 12)". */
  get pg(): { promedio: number; formula: string } {
    const n = this.cantidadDadosDeGolpe;
    const extra = n * this.mod("CON");
    return {
      promedio: Math.max(1, promedio(n, this.dadoDeGolpe, extra)),
      formula: `${n}d${this.dadoDeGolpe}${extra ? ` ${extra > 0 ? "+" : "−"} ${Math.abs(extra)}` : ""}`,
    };
  }

  /** Percepción pasiva incluye competencia en PER si la tiene (heredado de Ficha). */

  resolverAccion(a: AccionApi): AccionResuelta {
    const dados = leerDados(a.dd);
    if (!dados) return { nombre: a.n, texto: a.d ?? "" };
    const atributo = a.a ?? (a.t === "dist" ? "DES" : "FUE");
    const mod = this.mod(atributo);
    const tipo = a.t === "dist" ? "Ataque a distancia" : "Ataque cuerpo a cuerpo";
    const alcance = a.alc ?? (a.t === "dist" ? "alcance 24/96 m" : "alcance 1,5 m");
    const dano = `${promedio(dados.cantidad, dados.caras, mod)} (${a.dd}${mod ? ` ${mod > 0 ? "+" : "−"} ${Math.abs(mod)}` : ""})${a.td ? ` de daño ${a.td}` : ""}`;
    const texto = `${tipo}: ${conSigno(mod + this.bonifCompetencia)}, ${alcance}. Impacto: ${dano}.${a.d ? ` ${a.d}` : ""}`;
    return { nombre: a.n, texto };
  }

  // ── Salida ─────────────────────────────────────────────

  toJSON(): FichaBestiaApi {
    const api: FichaBestiaApi = {
      nom: this.nombre, tam: this.tamano, tip: this.tipo, vd: this.vd, ca: this.caBase, dg: this.cantidadDadosDeGolpe,
      ...this.baseApi(),
    };
    if (this.alineamiento !== "SA") api.ali = this.alineamiento;
    if (this.caNota) api.can = this.caNota;
    if (Object.keys(this.velocidades).length) api.vel = { ...this.velocidades };
    if (Object.keys(this.sentidos).length) api.sen = { ...this.sentidos };
    if (this.salvaciones.size) api.sal = ATRIBUTOS.filter((a) => this.salvaciones.has(a));
    const listas = { idi: this.idiomas, res: this.resistencias, inm: this.inmunidades, vul: this.vulnerabilidades, inc: this.inmunidadCondiciones } as const;
    for (const [k, l] of Object.entries(listas)) if (l.length) (api as unknown as Record<string, unknown>)[k] = [...l];
    if (this.rasgos.length) api.ras = [...this.rasgos];
    if (this.acciones.length) api.acc = [...this.acciones];
    if (this.reacciones.length) api.rea = [...this.reacciones];
    if (this.legendarias.length) api.leg = [...this.legendarias];
    if (this.descripcion) api.des = this.descripcion;
    return api;
  }

  aBloque(): BloqueBestia {
    const unir = (l: readonly string[]) => (l.length ? l.join(", ") : undefined);
    const velocidad = (Object.entries(this.velocidades) as [ClaveVelocidad, number][])
      .map(([k, n]) => `${VELOCIDADES[k] ? `${VELOCIDADES[k]} ` : ""}${metros(n)}`)
      .join(", ");
    const sentidos = [
      ...(Object.entries(this.sentidos) as [ClaveSentido, number][]).map(([k, n]) => `${SENTIDOS[k]} ${metros(n)}`),
      `Percepción pasiva ${this.percepcionPasiva}`,
    ].join(", ");
    const { promedio: pgProm, formula } = this.pg;
    return {
      nombre: this.nombre,
      linea: `${TAMANOS[this.tamano].nombre} ${this.tipo.toLowerCase()}, ${ALINEAMIENTOS[this.alineamiento].toLowerCase()}`,
      ca: `${this.caBase}${this.caNota ? ` (${this.caNota})` : ""}`,
      pg: `${pgProm} (${formula})`,
      iniciativa: `${conSigno(this.iniciativa)} (${10 + this.iniciativa})`,
      velocidad,
      atributos: Object.fromEntries(
        ATRIBUTOS.map((a) => [a, { puntuacion: this.atributos[a], mod: conSigno(this.mod(a)), salvacion: conSigno(this.salvacion(a)) }]),
      ) as BloqueBestia["atributos"],
      pericias: this.periciasComoTexto(),
      sentidos,
      idiomas: unir(this.idiomas) ?? "—",
      resistencias: unir(this.resistencias),
      inmunidades: unir([...this.inmunidades, ...this.inmunidadCondiciones]),
      vulnerabilidades: unir(this.vulnerabilidades),
      vd: `${this.vd} (PX ${this.px.toLocaleString("es-AR")}; BC ${conSigno(this.bonifCompetencia)})`,
      rasgos: this.rasgos.map((r) => ({ nombre: r.n, texto: r.d })),
      acciones: this.acciones.map((a) => this.resolverAccion(a)),
      reacciones: this.reacciones.map((r) => ({ nombre: r.n, texto: r.d })),
      legendarias: this.legendarias.map((r) => ({ nombre: r.n, texto: r.d })),
      descripcion: this.descripcion,
    };
  }
}
