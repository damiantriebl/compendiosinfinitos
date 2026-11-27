import { conSigno, leerAtributos, leerPericias } from "./normalizar";
import { LISTA_PERICIAS, PERICIAS, type Atributo, type Pericia } from "./tablas";

export type Atributos = Record<Atributo, number>;

/** Lo que comparten civiles y bestias en la API. Nada calculado. */
export interface FichaBaseApi {
  /** Puntuaciones por acrónimo. Las pone la tool de dados (civiles) o el modelo (bestias). */
  atr: Atributos;
  /** Pericias con competencia, por acrónimo: ["ATL", "PER"]. */
  comp?: Pericia[];
  /** Pericias con maestría (competencia doble). Implican competencia. */
  mae?: Pericia[];
}

export abstract class Ficha {
  readonly atributos: Readonly<Atributos>;
  readonly competencias: ReadonlySet<Pericia>;
  readonly maestrias: ReadonlySet<Pericia>;
  /** Lo que se corrigió o descartó al normalizar. No rompe; sirve para loguear y para reintentar el prompt. */
  readonly avisos: readonly string[];

  protected constructor(atributos: Atributos, competencias: Iterable<Pericia>, maestrias: Iterable<Pericia>, avisos: string[]) {
    const comp = new Set(competencias);
    const mae = new Set<Pericia>();
    for (const p of maestrias) {
      if (!comp.has(p)) {
        avisos.push(`mae: ${p} sin competencia; se agrega la competencia.`);
        comp.add(p);
      }
      mae.add(p);
    }
    this.atributos = Object.freeze({ ...atributos });
    this.competencias = comp;
    this.maestrias = mae;
    this.avisos = avisos;
  }

  /** Civiles: por nivel. Bestias: por VD. */
  abstract get bonifCompetencia(): number;
  /** Civiles: salen de la clase. Bestias: vienen en la ficha. */
  abstract get salvacionesCompetentes(): ReadonlySet<Atributo>;
  /** Forma compacta para la API. `JSON.stringify(ficha)` la usa. */
  abstract toJSON(): FichaBaseApi;

  static modificador(puntuacion: number): number {
    return Math.floor((puntuacion - 10) / 2);
  }

  mod(a: Atributo): number {
    return Ficha.modificador(this.atributos[a]);
  }

  salvacion(a: Atributo): number {
    return this.mod(a) + (this.salvacionesCompetentes.has(a) ? this.bonifCompetencia : 0);
  }

  /** Valor de una pericia: modificador + competencia (×2 con maestría). */
  valorPericia(p: Pericia): number {
    const veces = this.maestrias.has(p) ? 2 : this.competencias.has(p) ? 1 : 0;
    return this.mod(PERICIAS[p].atributo) + veces * this.bonifCompetencia;
  }

  get iniciativa(): number {
    return this.mod("DES");
  }

  get percepcionPasiva(): number {
    return 10 + this.valorPericia("PER");
  }

  /** "Percepción +5, Sigilo +4": solo las que tienen competencia, en orden alfabético como en los bloques. */
  periciasComoTexto(): string {
    return LISTA_PERICIAS.filter((p) => this.competencias.has(p))
      .map((p) => `${PERICIAS[p].nombre} ${conSigno(this.valorPericia(p))}`)
      .sort((a, b) => a.localeCompare(b, "es"))
      .join(", ");
  }

  protected baseApi(): FichaBaseApi {
    const ordenadas = (s: ReadonlySet<Pericia>) => LISTA_PERICIAS.filter((p) => s.has(p));
    const api: FichaBaseApi = { atr: { ...this.atributos } };
    if (this.competencias.size) api.comp = ordenadas(this.competencias);
    if (this.maestrias.size) api.mae = ordenadas(this.maestrias);
    return api;
  }

  /** Lectura compartida de atr/comp/mae para los `desdeApi` de las subclases. */
  protected static leerBase(o: Record<string, unknown>, avisos: string[]) {
    return {
      atributos: leerAtributos(o.atr, avisos),
      competencias: leerPericias(o.comp, "comp", avisos),
      maestrias: leerPericias(o.mae, "mae", avisos),
    };
  }
}
