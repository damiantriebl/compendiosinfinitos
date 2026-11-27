"use client";

/**
 * Página 1, columnas izquierda y media: bonificador por competencia, las seis tarjetas de atributo
 * (con tirada de salvación y habilidades) e inspiración heroica.
 *
 * - `DecoracionAtributos`: fragmento SVG en pt (va dentro del `<svg>` de la página; necesita `<DefsHoja/>` aparte).
 * - `renderAtributos`: controles propios para los campos de esas secciones (`undefined` para el resto).
 *
 * La geometría de los marcos sale de medir ov-1.png; la de círculos, cajas y rótulos se deriva de los bbox
 * del mapa (`CAMPOS_POR_CLAVE`), así todo envuelve a los campos sin moverlos.
 * Es "use client" para que una página server pueda pasar `renderAtributos` como referencia de cliente.
 */
import type { ReactNode } from "react";
import { CAMPOS_POR_CLAVE, type ClaveCampo } from "../../generado/campos.gen";
import { nombreAccesible } from "../../pagina/CapaControles";
import { Caja, CirculoAtributo, Encabezado, Rotulo } from "../../primitivas/decoracion";
import { CampoTexto } from "../../primitivas/campo-texto";
import { Marcador } from "../../primitivas/marcador";
import { decorativo, r2, rellenoLinea, rellenoPapel, rutaBiselada, rutaHuso, rutaRombo, trazoLinea, trazoSuave } from "../../primitivas/svg-comun";
import type { Bbox, Campo } from "../../tipos";

/* ------------------------------------------------------------------ datos */

type Atributo = "fue" | "des" | "con" | "int" | "sab" | "car";

interface Habilidad {
  /** Parte de la clave después de `<atributo>.` */
  clave: string;
  /** Nombre en minúscula como en el original. Un `\n` lo parte en dos líneas. */
  nombre: string;
  /** Cuerpo en pt cuando el nombre no entra a 5,5. */
  tamano?: number;
}

interface Tarjeta {
  atributo: Atributo;
  titulo: string;
  /**
   * Marco exterior medido sobre ov-1.png [x, y, w, h]. El borde superior es el de la pestaña del título
   * (la línea base del título queda 10,7 pt más abajo, como en el original).
   */
  marco: Bbox;
  habilidades: Habilidad[];
}

/** Columnas medidas sobre el original (pt). */
const COL_IZQ = { x: 11.5, w: 92 } as const;
const COL_MEDIA = { x: 118, w: 91.5 } as const;

const TARJETAS: readonly Tarjeta[] = [
  {
    atributo: "fue",
    titulo: "Fuerza",
    marco: [COL_IZQ.x, 188.6, COL_IZQ.w, 107.9],
    habilidades: [{ clave: "atletismo", nombre: "Atletismo" }],
  },
  {
    atributo: "des",
    titulo: "Destreza",
    marco: [COL_IZQ.x, 306, COL_IZQ.w, 136.5],
    habilidades: [
      { clave: "acrobacias", nombre: "Acrobacias" },
      { clave: "juego_de_manos", nombre: "Juego de manos" },
      { clave: "sigilo", nombre: "Sigilo" },
    ],
  },
  {
    atributo: "con",
    titulo: "Constitución",
    marco: [COL_IZQ.x, 452, COL_IZQ.w, 88.5],
    habilidades: [],
  },
  {
    atributo: "int",
    titulo: "Inteligencia",
    marco: [COL_MEDIA.x, 111, COL_MEDIA.w, 164.5],
    habilidades: [
      { clave: "conocimiento_arcano", nombre: "Conocimiento\narcano" },
      { clave: "historia", nombre: "Historia" },
      { clave: "investigacion", nombre: "Investigación" },
      { clave: "naturaleza", nombre: "Naturaleza" },
      { clave: "religion", nombre: "Religión" },
    ],
  },
  {
    atributo: "sab",
    titulo: "Sabiduría",
    marco: [COL_MEDIA.x, 284.4, COL_MEDIA.w, 164.6],
    habilidades: [
      { clave: "medicina", nombre: "Medicina" },
      { clave: "percepcion", nombre: "Percepción" },
      { clave: "perspicacia", nombre: "Perspicacia" },
      { clave: "supervivencia", nombre: "Supervivencia" },
      { clave: "trato_con_animales", nombre: "Trato con animales", tamano: 5 },
    ],
  },
  {
    atributo: "car",
    titulo: "Carisma",
    marco: [COL_MEDIA.x, 458.5, COL_MEDIA.w, 151],
    habilidades: [
      { clave: "engano", nombre: "Engaño" },
      { clave: "interpretacion", nombre: "Interpretación" },
      { clave: "intimidacion", nombre: "Intimidación" },
      { clave: "persuasion", nombre: "Persuasión" },
    ],
  },
];

/** Marcos de las dos cajas chicas de la columna izquierda. */
const MARCO_BONIF: Bbox = [COL_IZQ.x, 111.5, COL_IZQ.w, 67];
const MARCO_INSPIRACION: Bbox = [COL_IZQ.x, 551.5, COL_IZQ.w, 53];

/** Secciones del mapa que resuelve este módulo. */
export const SECCIONES_ATRIBUTOS = [
  "bonificador_competencia",
  "atributo_fue",
  "atributo_des",
  "atributo_con",
  "atributo_int",
  "atributo_sab",
  "atributo_car",
  "inspiracion_heroica",
] as const;

const bbox = (clave: string): Bbox => {
  const campo = CAMPOS_POR_CLAVE[clave as ClaveCampo];
  if (!campo) throw new Error(`Campo inexistente en el mapa: ${clave}`);
  return campo.bbox;
};

/** Centro vertical de un bbox. */
const medio = ([, y, , h]: Bbox) => y + h / 2;

/* ------------------------------------------------------------- decoración */

/** Filete horizontal fino dentro de una tarjeta, con rombitos en las puntas. */
function Separador({ x, w, y }: { x: number; w: number; y: number }) {
  return (
    <g {...decorativo}>
      <path d={`M${r2(x + 5)},${r2(y)} H${r2(x + w - 5)}`} style={trazoSuave(0.7)} />
      <path d={rutaRombo(x + 5, y, 2, 2)} style={rellenoLinea} />
      <path d={rutaRombo(x + w - 5, y, 2, 2)} style={rellenoLinea} />
    </g>
  );
}

/** Rótulo de una fila (salvación o habilidad), a la derecha del valor. */
function RotuloFila({ atributo, clave, texto, tamano = 5.5, peso = 400 }: {
  atributo: Atributo;
  clave: string;
  texto: string;
  tamano?: number;
  peso?: 400 | 500 | 600 | 700;
}) {
  const valor = bbox(`${atributo}.${clave}`);
  const comp = bbox(`${atributo}.${clave}_comp`);
  const x = valor[0] + valor[2] + 2.2;
  // El círculo y el valor no siempre comparten centro en el mapa: el rótulo va entre ambos.
  const base = (medio(comp) + medio(valor)) / 2 + tamano * 0.36;
  const lineas = texto.split("\n");
  // Dos líneas: se centran sobre la fila.
  const y0 = base - ((lineas.length - 1) * tamano * 1.1) / 2;
  return (
    <>
      {lineas.map((l, i) => (
        <Rotulo key={l} x={x} y={y0 + i * tamano * 1.1} texto={l} tamano={tamano} peso={peso} mayusculas={false} />
      ))}
    </>
  );
}

function TarjetaAtributo({ atributo, titulo, marco, habilidades }: Tarjeta) {
  const [x, y, w] = marco;
  const mod = bbox(`${atributo}.mod`);
  const punt = bbox(`${atributo}.puntuacion`);
  const salv = bbox(`${atributo}.salvacion`);
  const cx = mod[0] + mod[2] / 2;
  const cy = medio(mod);
  const caja: Bbox = [punt[0] - 1.5, punt[1] - 1.5, punt[2] + 3, punt[3] + 3];
  return (
    <g className={`hoja-tarjeta-atributo hoja-tarjeta-atributo--${atributo}`}>
      <Caja x={x} y={y} w={w} h={marco[3]} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto={titulo} tamano={7.5} base={10.7} filete={false} />
      <CirculoAtributo cx={cx} cy={cy} r={16} caja={caja} />
      <Rotulo x={caja[0] + caja[2] / 2} y={caja[1] + caja[3] + 6.5} texto="Puntuación" tamano={4.3} anclar="medio" />
      <Separador x={x} w={w} y={salv[1] - 4.5} />
      <RotuloFila atributo={atributo} clave="salvacion" texto="Tirada de salvación" tamano={4.9} peso={600} />
      {habilidades.length > 0 && (
        <>
          <Separador x={x} w={w} y={salv[1] + 16} />
          {habilidades.map((h) => (
            <RotuloFila key={h.clave} atributo={atributo} clave={h.clave} texto={h.nombre} tamano={h.tamano} />
          ))}
        </>
      )}
    </g>
  );
}

function TarjetaBonificador() {
  const [x, y, w, h] = MARCO_BONIF;
  const [bx, by, bw, bh] = bbox("bonif_competencia");
  const cy = by + bh / 2;
  return (
    <g className="hoja-bonificador">
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto={"Bonificador por\ncompetencia"} tamano={6.4} base={9.6} />
      <path d={rutaHuso(x + 9, bx - 5, cy, 1.6)} style={rellenoLinea} {...decorativo} />
      <path d={rutaHuso(bx + bw + 5, x + w - 9, cy, 1.6)} style={rellenoLinea} {...decorativo} />
      <path
        {...decorativo}
        d={rutaBiselada(bx - 2.5, by - 2, bw + 5, bh + 4, 3.5)}
        style={{ ...trazoLinea(1.3), ...rellenoPapel }}
      />
      <path {...decorativo} d={rutaBiselada(bx - 0.5, by, bw + 1, bh, 2)} style={trazoSuave(0.6)} />
    </g>
  );
}

function TarjetaInspiracion() {
  const [x, y, w, h] = MARCO_INSPIRACION;
  const m = bbox("inspiracion_heroica");
  const cx = m[0] + m[2] / 2;
  const cy = medio(m);
  return (
    <g className="hoja-inspiracion">
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto={"Inspiración\nheroica"} tamano={7} base={10.4} />
      {/* engaste en rombo alrededor de la casilla, con husos hacia los lados */}
      <g {...decorativo}>
        <path d={rutaHuso(x + 10, cx - 11, cy, 1.8)} style={rellenoLinea} />
        <path d={rutaHuso(cx + 11, x + w - 10, cy, 1.8)} style={rellenoLinea} />
        <path d={rutaRombo(cx, cy, 20, 20)} style={{ ...trazoLinea(1.2), ...rellenoPapel }} />
        <path d={rutaRombo(cx, cy, 15.5, 15.5)} style={trazoSuave(0.6)} />
      </g>
    </g>
  );
}

/** Decoración SVG de las columnas izquierda y media de la página 1. */
export function DecoracionAtributos() {
  return (
    <g className="hoja-atributos">
      <TarjetaBonificador />
      {TARJETAS.map((t) => (
        <TarjetaAtributo key={t.atributo} {...t} />
      ))}
      <TarjetaInspiracion />
    </g>
  );
}

/* -------------------------------------------------------------- controles */

const SECCIONES_SET: ReadonlySet<string> = new Set(SECCIONES_ATRIBUTOS);

/**
 * Control propio de cada campo de estas secciones; `undefined` para los demás (control genérico).
 * Mod, puntuación y BC: número. Salvación y habilidades: texto centrado sobre línea.
 * Competencia en salvación: círculo; en habilidad: círculo triestado (pericia). Inspiración: rombo.
 */
export function renderAtributos(campo: Campo): ReactNode | undefined {
  if (!SECCIONES_SET.has(campo.seccion)) return undefined;
  const aria = nombreAccesible(campo);
  if (campo.tipo === "casilla") {
    if (campo.seccion === "inspiracion_heroica") return <Marcador campo={campo} ariaLabel={aria} forma="rombo" />;
    const esSalvacion = campo.key.endsWith(".salvacion_comp");
    return <Marcador campo={campo} ariaLabel={aria} forma="circulo" triestado={!esSalvacion} />;
  }
  if (campo.key === "bonif_competencia" || campo.key.endsWith(".mod")) {
    return <CampoTexto campo={campo} ariaLabel={aria} numero />;
  }
  if (campo.key.endsWith(".puntuacion")) {
    return <CampoTexto campo={campo} ariaLabel={aria} numero tamano={9} />;
  }
  return <CampoTexto campo={campo} ariaLabel={aria} linea alinear="centro" tamano={7} />;
}
