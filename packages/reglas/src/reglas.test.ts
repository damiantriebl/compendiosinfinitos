import { CAMPOS } from "@repo/hoja";
import { describe, expect, it } from "vitest";
import { Dados, mulberry32 } from "./dados";
import { Ficha } from "./ficha";
import { FichaBestia, type FichaBestiaApi } from "./ficha-bestia";
import { FichaCivil, type FichaCivilApi } from "./ficha-civil";
import { ErrorFicha } from "./normalizar";
import { CLASES } from "./tablas";

const DAGNA: FichaCivilApi = {
  nom: "Dagna Picoroca",
  esp: "Enano",
  tra: "Artesano",
  cla: "Civil",
  niv: 1,
  atr: { FUE: 14, DES: 10, CON: 15, INT: 12, SAB: 11, CAR: 8 },
  comp: ["ATL", "INV"],
  arm: ["Martillo ligero"],
  her: ["Herramientas de herrero"],
  idi: ["Común", "Enano"],
  equ: ["Mandil de cuero", "Tenazas"],
  ras: "Ojo de forja.",
  asp: "Tuerta.",
  his: "Desconfía de los magos.",
  ali: "LN",
  mon: { pc: 12, pp: 4 },
};

const civil = (cambios: Partial<FichaCivilApi> = {}) => FichaCivil.desdeApi({ ...DAGNA, ...cambios });
const conAtr = (atr: Partial<FichaCivilApi["atr"]>) => ({ ...DAGNA.atr, ...atr });

describe("Ficha: reglas comunes", () => {
  it("modificador de atributo", () => {
    expect([1, 9, 10, 11, 12, 30].map(Ficha.modificador)).toEqual([-5, -1, 0, 0, 1, 10]);
  });

  it("pericias: sin competencia, con competencia y con maestría", () => {
    const f = civil({ mae: ["ATL"] });
    expect(f.valorPericia("ATL")).toBe(2 + 2 * 2); // FUE +2, maestría
    expect(f.valorPericia("INV")).toBe(1 + 2); // INT +1, competencia
    expect(f.valorPericia("SIG")).toBe(0); // DES +0
    expect(f.percepcionPasiva).toBe(10);
  });

  it("maestría sin competencia agrega la competencia y avisa", () => {
    const f = civil({ mae: ["SIG"] });
    expect(f.competencias.has("SIG")).toBe(true);
    expect(f.valorPericia("SIG")).toBe(4);
    expect(f.avisos.some((a) => a.includes("SIG"))).toBe(true);
  });
});

describe("FichaCivil: lo calculado", () => {
  it("bonificador de competencia por nivel", () => {
    expect([1, 4, 5, 9, 13, 17, 20].map((niv) => civil({ niv }).bonifCompetencia)).toEqual([2, 2, 3, 4, 5, 6, 6]);
  });

  it("salvaciones salen de la clase", () => {
    const g = civil({ cla: "Guerrero" });
    expect([...g.salvacionesCompetentes]).toEqual(["FUE", "CON"]);
    expect(g.salvacion("FUE")).toBe(2 + 2);
    expect(g.salvacion("DES")).toBe(0);
    expect(civil().salvacionesCompetentes.size).toBe(0);
  });

  it("CA: sin armadura, ligera, media con tope, pesada, escudo", () => {
    const des16 = conAtr({ DES: 16 });
    expect(civil().ca).toBe(10);
    expect(civil({ atr: des16 }).ca).toBe(13);
    expect(civil({ atr: des16, armd: "Cuero tachonado" }).ca).toBe(15);
    expect(civil({ atr: des16, armd: "Coraza" }).ca).toBe(16);
    expect(civil({ atr: des16, armd: "Placas" }).ca).toBe(18);
    expect(civil({ atr: des16, armd: "Placas", esc: true }).ca).toBe(20);
  });

  it("CA: defensa sin armadura de Bárbaro y Monje (el Monje la pierde con escudo)", () => {
    expect(civil({ cla: "Bárbaro", atr: conAtr({ DES: 16 }) }).ca).toBe(10 + 3 + 2);
    const monje = conAtr({ DES: 16, SAB: 16 });
    expect(civil({ cla: "Monje", atr: monje }).ca).toBe(10 + 3 + 3);
    expect(civil({ cla: "Monje", atr: monje, esc: true }).ca).toBe(10 + 3 + 2);
  });

  it("PG y dados de golpe", () => {
    expect(civil().pgMax).toBe(8 + 2);
    const g = civil({ cla: "Guerrero", niv: 5 });
    expect(g.pgMax).toBe(10 + 2 + 4 * (5 + 1 + 2));
    expect(g.dadosDeGolpe).toBe("5d10");
  });

  it("ataques: sutil y distancia usan DES; marciales según la clase", () => {
    const atr = conAtr({ FUE: 10, DES: 16 });
    const arma = (f: FichaCivil, nombre: string) => f.ataque(f.armas.find((a) => a.nombre === nombre)!);

    const c = civil({ atr, arm: ["Daga", "Arco corto", "Estoque"] });
    expect(arma(c, "Daga")).toEqual({ bonif: 5, dano: "1d4+3 perforante" });
    expect(arma(c, "Arco corto")?.bonif).toBe(5);
    expect(arma(c, "Estoque")?.bonif).toBe(3); // Civil: sin competencia con marciales

    const picaro = civil({ cla: "Pícaro", atr, arm: ["Estoque"] });
    expect(arma(picaro, "Estoque")?.bonif).toBe(5); // marcial con sutil

    const monje = civil({ cla: "Monje", atr, arm: ["Espada larga"] });
    expect(arma(monje, "Espada larga")).toEqual({ bonif: 0, dano: "1d8 cortante" }); // FUE +0, sin competencia
  });

  it("conjuros desde la aptitud de la clase", () => {
    const mago = civil({ cla: "Mago", atr: conAtr({ INT: 16 }) });
    expect(mago.aptitudMagica).toBe("INT");
    expect(mago.cdConjuros).toBe(8 + 2 + 3);
    expect(mago.ataqueConjuros).toBe(5);
    expect(civil().cdConjuros).toBeUndefined();
  });
});

describe("FichaCivil: normalización tolerante", () => {
  it("pericias por acrónimo o nombre, sin duplicados; avisa las desconocidas", () => {
    const f = civil({ comp: ["percepción", "per", "Percepción", "Volar"] as never });
    expect([...f.competencias]).toEqual(["PER"]);
    expect(f.avisos).toContain("comp: pericia desconocida «Volar».");
  });

  it("atributos por nombre, acotados a 1–30", () => {
    const f = FichaCivil.desdeApi({ ...DAGNA, atr: { fuerza: 35, Destreza: 10, con: 15, INT: 12, sab: 11, Carisma: 0 } });
    expect(f.atributos.FUE).toBe(30);
    expect(f.atributos.CAR).toBe(1);
    expect(f.avisos.filter((a) => a.includes("fuera de rango"))).toHaveLength(2);
  });

  it("sin atributos no hay ficha", () => {
    expect(() => FichaCivil.desdeApi({ ...DAGNA, atr: { FUE: 10 } })).toThrow(ErrorFicha);
    expect(() => FichaCivil.desdeApi("no es json")).toThrow(ErrorFicha);
  });

  it("acepta un string JSON y nombres sin tildes", () => {
    const f = FichaCivil.desdeApi(JSON.stringify({ ...DAGNA, cla: "paladin", ali: "legal neutral" }));
    expect(f.clase).toBe("Paladín");
    expect(f.alineamiento).toBe("LN");
  });

  it("clase o especie fuera de tabla: Civil / valores genéricos, con aviso", () => {
    const f = civil({ cla: "Nigromante", esp: "Kenku" });
    expect(f.clase).toBe("Civil");
    expect(f.especie).toBe("Kenku");
    expect(f.datosEspecie.velocidad).toBe(9);
    expect(f.avisos).toHaveLength(2);
  });

  it("armas fuera de tabla y propias", () => {
    const f = civil({ arm: ["Silla rota", { n: "Pala", dd: "1d6", td: "contundente" }] });
    expect(f.armas.map((a) => a.nombre)).toEqual(["Silla rota", "Pala"]);
    expect(f.ataque(f.armas[0]!)).toBeUndefined();
    expect(f.ataque(f.armas[1]!)).toEqual({ bonif: 4, dano: "1d6+2 contundente" });
  });
});

describe("FichaCivil: salida", () => {
  it("toJSON no lleva nada calculado", () => {
    const json = JSON.parse(JSON.stringify(civil()));
    expect(Object.keys(json).sort()).toEqual(
      ["ali", "arm", "asp", "atr", "cla", "comp", "equ", "esp", "her", "his", "idi", "mon", "niv", "nom", "ras", "tra"],
    );
  });

  it("aHoja produce los valores esperados", () => {
    const v = civil().aHoja();
    expect(v).toMatchObject({
      nombre: "Dagna Picoroca",
      ca: "10",
      pg_max: "10",
      dg_max: "1d8",
      bonif_competencia: "+2",
      tamano: "M",
      velocidad: "9 m",
      "fue.mod": "+2",
      "fue.atletismo": "+4",
      "fue.atletismo_comp": true,
      "int.investigacion": "+3",
      "car.persuasion": "-1",
      "armas_y_trucos.1.bonif_atq_cd": "+4",
      "armas_y_trucos.1.dano_tipo": "1d4+2 contundente",
      alineamiento: "Legal neutral",
      armas: "Sencillas",
      pc: "12",
    });
    expect(v["des.sigilo_comp"]).toBeUndefined();
    expect(v.atributos_especie).toMatch(/Visión en la oscuridad \(36 m\)/);
  });

  it("toda clave de aHoja existe en la hoja de personaje", () => {
    const claves = new Set<string>(CAMPOS.map((c) => c.key));
    const mago = civil({ cla: "Mago", arm: ["Daga", "Bastón", "Dardo"], mae: ["INV"] });
    const faltantes = Object.keys(mago.aHoja()).filter((k) => !claves.has(k));
    expect(faltantes).toEqual([]);
  });

  it("ida y vuelta por la hoja conserva la ficha (salvo armadura y escudo)", () => {
    const f = civil({ mae: ["ATL"], sub: "Herrería fina", niv: 6 });
    expect(FichaCivil.desdeHoja(f.aHoja()).toJSON()).toEqual(f.toJSON());
  });
});

describe("FichaBestia", () => {
  const CENIZO: FichaBestiaApi = {
    nom: "Cenizo",
    tam: "G",
    tip: "Monstruosidad",
    ali: "N",
    vd: "5",
    ca: 15,
    can: "armadura natural",
    dg: 10,
    atr: { FUE: 19, DES: 12, CON: 16, INT: 4, SAB: 14, CAR: 6 },
    comp: ["PER", "SIG"],
    sen: { sis: 18 },
    vel: { cam: 12, exc: 6 },
    acc: [
      { n: "Multiataque", d: "Hace dos ataques de Pisotón." },
      { n: "Pisotón", dd: "2d8", td: "contundente" },
    ],
  };

  it("competencia y PX salen del VD", () => {
    const b = FichaBestia.desdeApi(CENIZO);
    expect(b.bonifCompetencia).toBe(3);
    expect(b.px).toBe(1800);
    expect(FichaBestia.desdeApi({ ...CENIZO, vd: 0.25 }).vd).toBe("1/4");
    expect(FichaBestia.desdeApi({ ...CENIZO, vd: "30" }).bonifCompetencia).toBe(9);
  });

  it("PG por tamaño y dados de golpe", () => {
    expect(FichaBestia.desdeApi(CENIZO).pg).toEqual({ promedio: 85, formula: "10d10 + 30" });
  });

  it("bloque con ataques calculados", () => {
    const bloque = FichaBestia.desdeApi(CENIZO).aBloque();
    expect(bloque.linea).toBe("Grande monstruosidad, neutral");
    expect(bloque.pg).toBe("85 (10d10 + 30)");
    expect(bloque.pericias).toBe("Percepción +5, Sigilo +4");
    expect(bloque.sentidos).toBe("Sentido sísmico 18 m, Percepción pasiva 15");
    expect(bloque.velocidad).toBe("12 m, excavar 6 m");
    expect(bloque.acciones).toEqual([
      { nombre: "Multiataque", texto: "Hace dos ataques de Pisotón." },
      { nombre: "Pisotón", texto: "Ataque cuerpo a cuerpo: +7, alcance 1,5 m. Impacto: 13 (2d8 + 4) de daño contundente." },
    ]);
    expect(bloque.vd).toMatch(/^5 \(PX 1.?800; BC \+3\)$/);
  });

  it("salvaciones elegidas viajan y se suman", () => {
    const b = FichaBestia.desdeApi({ ...CENIZO, sal: ["CON", "sabiduria"] as never });
    expect(b.salvacion("CON")).toBe(3 + 3);
    expect(b.salvacion("SAB")).toBe(2 + 3);
    expect(b.toJSON().sal).toEqual(["CON", "SAB"]);
  });

  it("toJSON es estable ida y vuelta", () => {
    const b = FichaBestia.desdeApi(CENIZO);
    expect(FichaBestia.desdeApi(b.toJSON()).toJSON()).toEqual(b.toJSON());
  });
});

describe("Dados: la tool", () => {
  it("4d6 sin el menor queda entre 3 y 18", () => {
    const dados = new Dados(mulberry32(42));
    const tiradas = Array.from({ length: 2000 }, () => dados.cuatroD6SinMenor());
    expect(Math.min(...tiradas)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...tiradas)).toBeLessThanOrEqual(18);
  });

  it("misma semilla, misma tirada", () => {
    expect(new Dados(mulberry32(7)).tiradaDeAtributos()).toEqual(new Dados(mulberry32(7)).tiradaDeAtributos());
  });

  it("asignar respeta la prioridad de la clase", () => {
    const atr = Dados.asignar([8, 15, 12, 14, 10, 13], CLASES.Mago.prioridad);
    expect(atr).toEqual({ INT: 15, CON: 14, DES: 13, SAB: 12, CAR: 10, FUE: 8 });
  });
});
