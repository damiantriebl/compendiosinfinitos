import { Ficha, type Atributos, type FichaBaseApi } from "./ficha";
import { buscarEn, conSigno, entero, leerAlineamiento, leerDados, lista, objeto, texto } from "./normalizar";
import {
  ALINEAMIENTOS, ARMADURAS, ARMAS, ATRIBUTOS, CLASES, ESPECIES, ESPECIE_GENERICA, LISTA_PERICIAS, PERICIAS,
  type Alineamiento, type Atributo, type DatosArma, type DatosClase, type DatosEspecie, type Pericia,
  type Propiedad, type TipoDano,
} from "./tablas";

export type ValoresHoja = Record<string, string | boolean>;

export const MONEDAS = ["pc", "pp", "pe", "po", "ppt"] as const;
export type Moneda = (typeof MONEDAS)[number];

/** Arma fuera de tabla (improvisada, homebrew). */
export interface ArmaPropiaApi { n: string; dd: string; td: TipoDano; p?: Propiedad[] }

export interface FichaCivilApi extends FichaBaseApi {
  nom: string;
  /** Especie: se busca en la tabla; si no está, se conserva el nombre. */
  esp: string;
  tra?: string;
  /** Clase 2024 o "Civil". De acá salen salvaciones, dado de golpe, armas y armaduras. */
  cla: string;
  sub?: string;
  niv?: number;
  /** Armas por nombre de tabla, o propias. */
  arm?: (string | ArmaPropiaApi)[];
  armd?: string;
  esc?: boolean;
  her?: string[];
  idi?: string[];
  equ?: string[];
  /** Rasgos propios (oficio, dotes…). Los de especie los pone la tabla. */
  ras?: string;
  asp?: string;
  his?: string;
  ali?: Alineamiento;
  mon?: Partial<Record<Moneda, number>>;
}

export interface ArmaResuelta { nombre: string; datos?: DatosArma; propia: boolean }

interface DatosFichaCivil {
  atributos: Atributos;
  competencias: Pericia[];
  maestrias: Pericia[];
  nombre: string;
  especie: string;
  trasfondo?: string;
  clase: string;
  subclase?: string;
  nivel: number;
  armas: ArmaResuelta[];
  armadura?: keyof typeof ARMADURAS;
  escudo: boolean;
  herramientas: string[];
  idiomas: string[];
  equipo: string[];
  rasgos?: string;
  aspecto?: string;
  historia?: string;
  alineamiento?: Alineamiento;
  monedas: Record<Moneda, number>;
}

const FILAS_ARMAS = 6;
const TIPOS_DANO = new Set<string>(["contundente", "cortante", "perforante", "ácido", "frío", "fuego", "fuerza", "necrótico", "psíquico", "radiante", "relámpago", "trueno", "veneno"]);

export class FichaCivil extends Ficha {
  readonly nombre: string;
  readonly especie: string;
  readonly trasfondo?: string;
  readonly clase: string;
  readonly subclase?: string;
  readonly nivel: number;
  readonly armas: readonly ArmaResuelta[];
  readonly armadura?: keyof typeof ARMADURAS;
  readonly escudo: boolean;
  readonly herramientas: readonly string[];
  readonly idiomas: readonly string[];
  readonly equipo: readonly string[];
  readonly rasgos?: string;
  readonly aspecto?: string;
  readonly historia?: string;
  readonly alineamiento?: Alineamiento;
  readonly monedas: Readonly<Record<Moneda, number>>;

  private constructor(d: DatosFichaCivil, avisos: string[]) {
    super(d.atributos, d.competencias, d.maestrias, avisos);
    this.nombre = d.nombre;
    this.especie = d.especie;
    this.trasfondo = d.trasfondo;
    this.clase = d.clase;
    this.subclase = d.subclase;
    this.nivel = d.nivel;
    this.armas = d.armas;
    this.armadura = d.armadura;
    this.escudo = d.escudo;
    this.herramientas = d.herramientas;
    this.idiomas = d.idiomas;
    this.equipo = d.equipo;
    this.rasgos = d.rasgos;
    this.aspecto = d.aspecto;
    this.historia = d.historia;
    this.alineamiento = d.alineamiento;
    this.monedas = d.monedas;
  }

  // ── Entrada ─────────────────────────────────────────────

  /** Normaliza el JSON del modelo/API. Tolera nombres completos, tildes y mayúsculas; corrige y avisa. */
  static desdeApi(raw: unknown): FichaCivil {
    const o = objeto(raw);
    const avisos: string[] = [];
    const base = Ficha.leerBase(o, avisos);

    const nombre = texto(o.nom, 80) ?? "Sin nombre";
    if (!texto(o.nom)) avisos.push("nom: falta el nombre.");

    const especieTabla = buscarEn(ESPECIES, o.esp);
    const especie = especieTabla ?? texto(o.esp, 40) ?? "Humano";
    if (!especieTabla) avisos.push(`esp: «${especie}» no está en la tabla; se usan tamaño M y 9 m.`);

    const claseTabla = buscarEn(CLASES, o.cla);
    const clase = claseTabla ?? "Civil";
    if (!claseTabla && o.cla != null) avisos.push(`cla: «${String(o.cla)}» no está en la tabla; se usa Civil.`);

    const armadura = buscarEn(ARMADURAS, o.armd);
    if (o.armd != null && !armadura) avisos.push(`armd: «${String(o.armd)}» no está en la tabla; se ignora.`);

    const armas = (Array.isArray(o.arm) ? o.arm : lista(o.arm)).flatMap((x): ArmaResuelta[] => {
      if (typeof x === "string") {
        const clave = buscarEn(ARMAS, x);
        if (clave) return [{ nombre: clave, datos: ARMAS[clave], propia: false }];
        avisos.push(`arm: «${x}» fuera de tabla; va sin ataque calculado.`);
        return [{ nombre: x.trim(), propia: true }];
      }
      if (x && typeof x === "object") {
        const p = x as Partial<ArmaPropiaApi>;
        const nombreArma = texto(p.n, 40);
        if (nombreArma && leerDados(p.dd) && typeof p.td === "string" && TIPOS_DANO.has(p.td)) {
          return [{ nombre: nombreArma, propia: true, datos: { categoria: "sencilla", dado: p.dd!, tipo: p.td as TipoDano, propiedades: p.p ?? [] } }];
        }
        avisos.push("arm: arma propia incompleta (n, dd, td); se descarta.");
      }
      return [];
    });

    const monedasRaw = o.mon && typeof o.mon === "object" ? (o.mon as Record<string, unknown>) : {};
    const monedas = Object.fromEntries(
      MONEDAS.map((m) => [m, entero(monedasRaw[m], 0, 1_000_000, 0, `mon.${m}`, avisos)]),
    ) as Record<Moneda, number>;

    return new FichaCivil(
      {
        ...base,
        nombre,
        especie,
        trasfondo: texto(o.tra, 40),
        clase,
        subclase: texto(o.sub, 40),
        nivel: entero(o.niv, 1, 20, 1, "niv", avisos),
        armas,
        armadura,
        escudo: o.esc === true,
        herramientas: lista(o.her),
        idiomas: lista(o.idi),
        equipo: lista(o.equ),
        rasgos: texto(o.ras),
        aspecto: texto(o.asp),
        historia: texto(o.his),
        alineamiento: leerAlineamiento(o.ali),
        monedas,
      },
      avisos,
    );
  }

  /**
   * Reconstruye la ficha desde la hoja (p. ej. después de que el usuario la editó) para mandarla compacta.
   * La maestría no tiene casilla: se deduce si el valor escrito es mod + 2×competencia.
   */
  static desdeHoja(v: ValoresHoja): FichaCivil {
    const s = (k: string) => (typeof v[k] === "string" ? (v[k] as string) : undefined);
    const atr = Object.fromEntries(ATRIBUTOS.map((a) => [a, Number(s(`${a.toLowerCase()}.puntuacion`) ?? 10)]));
    const nivel = Number(s("nivel") ?? 1) || 1;
    const bc = 2 + Math.floor((nivel - 1) / 4);
    const comp: Pericia[] = [];
    const mae: Pericia[] = [];
    for (const p of LISTA_PERICIAS) {
      const { atributo, clave } = PERICIAS[p];
      const k = `${atributo.toLowerCase()}.${clave}`;
      if (v[`${k}_comp`] !== true) continue;
      comp.push(p);
      if (Number(s(k)) === Ficha.modificador(atr[atributo] ?? 10) + 2 * bc) mae.push(p);
    }
    const armas = Array.from({ length: FILAS_ARMAS }, (_, i) => s(`armas_y_trucos.${i + 1}.nombre`)).filter(Boolean);
    const alineamiento = Object.entries(ALINEAMIENTOS).find(([, nombre]) => nombre === s("alineamiento"))?.[0];
    const separar = (k: string) => lista(s(k));
    return FichaCivil.desdeApi({
      nom: s("nombre"), esp: s("especie"), tra: s("trasfondo"), cla: s("clase"), sub: s("subclase"), niv: nivel,
      atr, comp, mae, arm: armas, her: separar("herramientas"), idi: separar("idiomas"), equ: separar("equipo"),
      ras: s("rasgos_clase_col1"), asp: s("aspecto"), his: s("historia_personalidad"), ali: alineamiento,
      mon: Object.fromEntries(MONEDAS.map((m) => [m, Number(s(m) ?? 0)])),
    } satisfies Partial<Record<keyof FichaCivilApi, unknown>>);
    // Nota: armadura y escudo no se reconstruyen (la hoja no los guarda por nombre).
  }

  // ── Reglas (todo lo calculado) ─────────────────────────────

  get datosClase(): DatosClase {
    return CLASES[this.clase as keyof typeof CLASES] ?? CLASES.Civil;
  }

  get datosEspecie(): DatosEspecie {
    return ESPECIES[this.especie as keyof typeof ESPECIES] ?? ESPECIE_GENERICA;
  }

  get bonifCompetencia(): number {
    return 2 + Math.floor((this.nivel - 1) / 4);
  }

  get salvacionesCompetentes(): ReadonlySet<Atributo> {
    return new Set(this.datosClase.salvaciones);
  }

  /** Nivel 1: dado máximo + CON. Cada nivel siguiente: promedio fijo (dado/2 + 1) + CON. Mínimo 1 por nivel. */
  get pgMax(): number {
    const { dado } = this.datosClase;
    const con = this.mod("CON");
    return Math.max(1, dado + con) + (this.nivel - 1) * Math.max(1, dado / 2 + 1 + con);
  }

  get dadosDeGolpe(): string {
    return `${this.nivel}d${this.datosClase.dado}`;
  }

  get ca(): number {
    const des = this.mod("DES");
    const escudo = this.escudo ? 2 : 0;
    if (!this.armadura) {
      const extra = this.datosClase.defensaSinArmadura;
      // El Monje pierde la defensa sin armadura si usa escudo.
      if (extra && !(extra === "SAB" && this.escudo)) return 10 + des + this.mod(extra) + escudo;
      return 10 + des + escudo;
    }
    const { tipo, ca } = ARMADURAS[this.armadura];
    const base = tipo === "ligera" ? ca + des : tipo === "media" ? ca + Math.min(des, 2) : ca;
    return base + escudo;
  }

  competenteCon(arma: DatosArma): boolean {
    const c = this.datosClase;
    if (c.armas.includes(arma.categoria)) return true;
    return arma.categoria === "marcial" && (c.marcialesCon ?? []).some((p) => arma.propiedades.includes(p));
  }

  /** Bonificador de ataque y daño. A distancia usa DES; sutil, la mejor entre FUE y DES; el resto, FUE. */
  ataque(arma: ArmaResuelta): { bonif: number; dano: string } | undefined {
    if (!arma.datos) return undefined;
    const { propiedades, dado, tipo } = arma.datos;
    const fue = this.mod("FUE");
    const des = this.mod("DES");
    const mod = propiedades.includes("distancia") ? des : propiedades.includes("sutil") ? Math.max(fue, des) : fue;
    const competencia = arma.propia || this.competenteCon(arma.datos) ? this.bonifCompetencia : 0;
    return { bonif: mod + competencia, dano: `${dado}${mod ? conSigno(mod) : ""} ${tipo}` };
  }

  get aptitudMagica(): Atributo | undefined {
    return this.datosClase.aptitud;
  }

  get cdConjuros(): number | undefined {
    const a = this.aptitudMagica;
    return a ? 8 + this.bonifCompetencia + this.mod(a) : undefined;
  }

  get ataqueConjuros(): number | undefined {
    const a = this.aptitudMagica;
    return a ? this.bonifCompetencia + this.mod(a) : undefined;
  }

  // ── Salida ─────────────────────────────────────────────

  /** JSON compacto, sin nada calculado. Es lo que viaja por la API y lo que usa `JSON.stringify`. */
  toJSON(): FichaCivilApi {
    const api: FichaCivilApi = { nom: this.nombre, esp: this.especie, cla: this.clase, niv: this.nivel, ...this.baseApi() };
    if (this.trasfondo) api.tra = this.trasfondo;
    if (this.subclase) api.sub = this.subclase;
    if (this.armas.length) {
      api.arm = this.armas.map((a) =>
        a.propia && a.datos ? { n: a.nombre, dd: a.datos.dado, td: a.datos.tipo, ...(a.datos.propiedades.length ? { p: [...a.datos.propiedades] } : {}) } : a.nombre,
      );
    }
    if (this.armadura) api.armd = this.armadura;
    if (this.escudo) api.esc = true;
    if (this.herramientas.length) api.her = [...this.herramientas];
    if (this.idiomas.length) api.idi = [...this.idiomas];
    if (this.equipo.length) api.equ = [...this.equipo];
    if (this.rasgos) api.ras = this.rasgos;
    if (this.aspecto) api.asp = this.aspecto;
    if (this.historia) api.his = this.historia;
    if (this.alineamiento) api.ali = this.alineamiento;
    const mon = Object.fromEntries(MONEDAS.filter((m) => this.monedas[m] > 0).map((m) => [m, this.monedas[m]]));
    if (Object.keys(mon).length) api.mon = mon;
    return api;
  }

  /** Expande todo a las claves de la hoja de personaje (`@repo/hoja`). Las casillas en false se omiten. */
  aHoja(): ValoresHoja {
    const v: ValoresHoja = {};
    const poner = (k: string, valor: string | number | boolean | undefined) => {
      if (valor === undefined || valor === false || valor === "") return;
      v[k] = typeof valor === "number" ? String(valor) : valor;
    };
    const especie = this.datosEspecie;
    const clase = this.datosClase;

    poner("nombre", this.nombre);
    poner("trasfondo", this.trasfondo);
    poner("clase", this.clase);
    poner("subclase", this.subclase);
    poner("especie", this.especie);
    poner("nivel", this.nivel);
    poner("ca", this.ca);
    poner("pg_max", this.pgMax);
    poner("pg_actuales", this.pgMax);
    poner("dg_max", this.dadosDeGolpe);
    poner("bonif_competencia", conSigno(this.bonifCompetencia));
    poner("iniciativa", conSigno(this.iniciativa));
    poner("velocidad", `${String(especie.velocidad).replace(".", ",")} m`);
    poner("tamano", especie.tamano);
    poner("percepcion_pasiva", this.percepcionPasiva);

    for (const a of ATRIBUTOS) {
      const p = a.toLowerCase();
      poner(`${p}.puntuacion`, this.atributos[a]);
      poner(`${p}.mod`, conSigno(this.mod(a)));
      poner(`${p}.salvacion`, conSigno(this.salvacion(a)));
      poner(`${p}.salvacion_comp`, this.salvacionesCompetentes.has(a));
    }
    for (const pericia of LISTA_PERICIAS) {
      const { atributo, clave } = PERICIAS[pericia];
      const k = `${atributo.toLowerCase()}.${clave}`;
      poner(k, conSigno(this.valorPericia(pericia)));
      poner(`${k}_comp`, this.competencias.has(pericia));
    }

    this.armas.slice(0, FILAS_ARMAS).forEach((arma, i) => {
      const fila = `armas_y_trucos.${i + 1}`;
      const at = this.ataque(arma);
      poner(`${fila}.nombre`, arma.nombre);
      poner(`${fila}.bonif_atq_cd`, at && conSigno(at.bonif));
      poner(`${fila}.dano_tipo`, at?.dano);
      poner(`${fila}.notas`, arma.datos?.propiedades.map((p) => p.replace("_", " ")).join(", "));
    });

    poner("rasgos_clase_col1", this.rasgos);
    const vision = especie.vision ? `Visión en la oscuridad (${especie.vision} m).\n` : "";
    poner("atributos_especie", `${vision}${especie.rasgos}`.trim());
    poner("armadura_ligera", clase.armaduras.includes("ligera"));
    poner("armadura_media", clase.armaduras.includes("media"));
    poner("armadura_pesada", clase.armaduras.includes("pesada"));
    poner("escudos", clase.escudos);
    poner("armas", clase.armas.map((c) => (c === "sencilla" ? "Sencillas" : "Marciales")).join(", "));
    poner("herramientas", this.herramientas.join(", "));

    const apt = this.aptitudMagica;
    if (apt) {
      poner("aptitud_magica", apt);
      poner("mod_aptitud_magica", conSigno(this.mod(apt)));
      poner("cd_salvacion_conjuros", this.cdConjuros);
      poner("bonif_ataque_conjuros", conSigno(this.ataqueConjuros!));
    }

    poner("aspecto", this.aspecto);
    poner("historia_personalidad", this.historia);
    poner("alineamiento", this.alineamiento && ALINEAMIENTOS[this.alineamiento]);
    poner("idiomas", this.idiomas.join(", "));
    poner("equipo", this.equipo.join(", "));
    for (const m of MONEDAS) poner(m, this.monedas[m] || undefined);
    return v;
  }

  /** "Dagna Picoroca · enano, civil 1": para mostrar después de generar. */
  get resumen(): string {
    return `${this.nombre} · ${this.especie.toLowerCase()}, ${this.clase.toLowerCase()} ${this.nivel}`;
  }
}
