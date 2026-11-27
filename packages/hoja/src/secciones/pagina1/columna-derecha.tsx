"use client";

/**
 * Página 1, columna derecha: stats rápidas (iniciativa, velocidad, tamaño, percepción pasiva), tabla de armas y trucos
 * de daño, rasgos de clase, atributos de especie y dotes.
 *
 * - `DecoracionColumnaDerecha`: fragmento SVG en pt (necesita `<DefsHoja/>` aparte por las retículas).
 * - `renderColumnaDerecha`: controles propios para esas secciones (`undefined` para el resto).
 *
 * Los marcos se midieron sobre ov-1.png (838 px ≙ 603,12 pt). Cajas de valor, rótulos de columna y retículas
 * se derivan de los bbox del mapa, así envuelven a los campos sin moverlos.
 */
import type { ReactNode } from "react";
import { CAMPOS_POR_CLAVE, type ClaveCampo } from "../../generado/campos.gen";
import { nombreAccesible } from "../../pagina/CapaControles";
import { AreaTexto } from "../../primitivas/area-texto";
import { CampoTexto } from "../../primitivas/campo-texto";
import { anchoRotulo, Caja, Encabezado, Rotulo } from "../../primitivas/decoracion";
import { Reticula } from "../../primitivas/reticula";
import { decorativo, r2, rellenoLinea, rutaRombo, trazoSuave } from "../../primitivas/svg-comun";
import type { Bbox, Campo } from "../../tipos";

/** Secciones del mapa que resuelve este módulo. */
export const SECCIONES_COLUMNA_DERECHA = [
  "stats_rapidas",
  "armas_y_trucos",
  "rasgos_de_clase",
  "atributos_de_especie",
  "dotes",
] as const;

/* ------------------------------------------------------------- geometría */

/** Bordes de la columna derecha (pt). */
const COL = { x: 221.5, fin: 591.5 } as const;

const STATS: readonly { clave: ClaveCampo; titulo: string }[] = [
  { clave: "iniciativa", titulo: "Iniciativa" },
  { clave: "velocidad", titulo: "Velocidad" },
  { clave: "tamano", titulo: "Tamaño" },
  { clave: "percepcion_pasiva", titulo: "Percepción pasiva" },
];
/** Caja de cada stat: centrada en su campo. */
const STAT = { y: 111.5, w: 84, h: 44.5 } as const;

const MARCO_ARMAS: Bbox = [COL.x, 164, COL.fin - COL.x, 155];
const COLUMNAS_ARMAS: readonly { celda: string; titulo: string }[] = [
  { celda: "nombre", titulo: "Nombre" },
  { celda: "bonif_atq_cd", titulo: "Bonif. atq./CD" },
  { celda: "dano_tipo", titulo: "Daño y tipo" },
  { celda: "notas", titulo: "Notas" },
];

const MARCO_RASGOS: Bbox = [COL.x, 327.5, COL.fin - COL.x, 232];
const MARCO_ESPECIE: Bbox = [COL.x, 568.5, 178, 195];
const MARCO_DOTES: Bbox = [405.5, 568.5, COL.fin - 405.5, 195];

const bbox = (clave: string): Bbox => {
  const campo = CAMPOS_POR_CLAVE[clave as ClaveCampo];
  if (!campo) throw new Error(`Campo inexistente en el mapa: ${clave}`);
  return campo.bbox;
};

/* ------------------------------------------------------------ decoración */

/** Cuerpo del título que entra en `ancho` sin pasar de `max`. */
const cuerpoQueEntra = (texto: string, ancho: number, max: number) =>
  Math.min(max, ancho / anchoRotulo(texto, 1));

function CajaStat({ clave, titulo }: { clave: ClaveCampo; titulo: string }) {
  const [fx, fy, fw, fh] = bbox(clave);
  const x = fx + fw / 2 - STAT.w / 2;
  return (
    <g className="hoja-stat">
      <Caja x={x} y={STAT.y} w={STAT.w} h={STAT.h} bisel={6} doble />
      <Encabezado
        x={x}
        y={STAT.y}
        w={STAT.w}
        texto={titulo}
        tamano={cuerpoQueEntra(titulo, STAT.w - 12, 6.5)}
        base={9.5}
      />
      <Caja x={fx - 3} y={fy - 1.5} w={fw + 6} h={fh + 3} bisel={3} grosor={0.8} />
    </g>
  );
}

/** Contorno fino del área escribible con su retícula. */
function AreaReticulada({ area }: { area: Bbox }) {
  const [x, y, w, h] = area;
  return (
    <g {...decorativo}>
      <Reticula x={x} y={y} w={w} h={h} tipo="rejilla" />
      <rect x={r2(x)} y={r2(y)} width={r2(w)} height={r2(h)} style={trazoSuave(0.6)} />
    </g>
  );
}

/** Caja con encabezado y una o más áreas reticuladas (rasgos, especie, dotes). */
function CajaArea({ marco, titulo, areas, clase }: { marco: Bbox; titulo: string; areas: Bbox[]; clase: string }) {
  const [x, y, w, h] = marco;
  return (
    <g className={clase}>
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto={titulo} tamano={7} base={11} />
      {areas.map((a) => (
        <AreaReticulada key={a.join(",")} area={a} />
      ))}
    </g>
  );
}

function TablaArmas() {
  const [x, y, w, h] = MARCO_ARMAS;
  const yColumnas = y + 28;
  return (
    <g className="hoja-armas">
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto="Armas y trucos de daño" tamano={7} base={11.5} />
      {COLUMNAS_ARMAS.map(({ celda, titulo }) => (
        <Rotulo
          key={celda}
          x={bbox(`armas_y_trucos.1.${celda}`)[0] + 1.5}
          y={yColumnas}
          texto={titulo}
          tamano={5}
          peso={600}
          mayusculas={false}
        />
      ))}
      <g {...decorativo}>
        <path d={`M${r2(x + 6)},${r2(yColumnas + 3)} H${r2(x + w - 6)}`} style={trazoSuave(0.6)} />
        <path d={rutaRombo(x + 6, yColumnas + 3, 2, 2)} style={rellenoLinea} />
        <path d={rutaRombo(x + w - 6, yColumnas + 3, 2, 2)} style={rellenoLinea} />
      </g>
    </g>
  );
}

/** Decoración SVG de la columna derecha de la página 1. */
export function DecoracionColumnaDerecha() {
  return (
    <g className="hoja-columna-derecha">
      {STATS.map((s) => (
        <CajaStat key={s.clave} {...s} />
      ))}
      <TablaArmas />
      <CajaArea
        clase="hoja-rasgos"
        marco={MARCO_RASGOS}
        titulo="Rasgos de clase"
        areas={[bbox("rasgos_clase_col1"), bbox("rasgos_clase_col2")]}
      />
      <CajaArea
        clase="hoja-especie"
        marco={MARCO_ESPECIE}
        titulo="Atributos de especie"
        areas={[bbox("atributos_especie")]}
      />
      <CajaArea clase="hoja-dotes" marco={MARCO_DOTES} titulo="Dotes" areas={[bbox("dotes")]} />
    </g>
  );
}

/* -------------------------------------------------------------- controles */

const SECCIONES_SET: ReadonlySet<string> = new Set(SECCIONES_COLUMNA_DERECHA);

/** Stats: número grande. Armas: texto sobre línea. Rasgos, especie y dotes: área de texto. */
export function renderColumnaDerecha(campo: Campo): ReactNode | undefined {
  if (!SECCIONES_SET.has(campo.seccion)) return undefined;
  const aria = nombreAccesible(campo);
  if (campo.seccion === "stats_rapidas") return <CampoTexto campo={campo} ariaLabel={aria} numero tamano={12} />;
  if (campo.seccion === "armas_y_trucos") {
    const centrado = campo.key.endsWith(".bonif_atq_cd");
    return <CampoTexto campo={campo} ariaLabel={aria} linea tamano={7} alinear={centrado ? "centro" : "izquierda"} />;
  }
  return <AreaTexto campo={campo} ariaLabel={aria} tamano={7} />;
}
