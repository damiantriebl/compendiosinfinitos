"use client";

/**
 * Página 2, columna derecha: aspecto, historia y personalidad (+ alineamiento), idiomas, equipo (+ 3 líneas de
 * sintonización con rombo) y monedas (PC, PP, PE, PO, PPT).
 *
 * Sin overlay de referencia: cada marco envuelve los bbox del mapa con el mismo margen.
 */
import type { ReactNode } from "react";
import { CAMPOS_POR_CLAVE, type ClaveCampo } from "../../generado/campos.gen";
import { nombreAccesible } from "../../pagina/CapaControles";
import { AreaTexto } from "../../primitivas/area-texto";
import { CampoTexto } from "../../primitivas/campo-texto";
import { Caja, Encabezado, Rotulo } from "../../primitivas/decoracion";
import { Marcador } from "../../primitivas/marcador";
import { Reticula } from "../../primitivas/reticula";
import { decorativo, r2, rellenoLinea, rutaRombo, trazoSuave } from "../../primitivas/svg-comun";
import type { Bbox, Campo } from "../../tipos";

export const SECCIONES_COLUMNA_DERECHA_2 = [
  "aspecto",
  "historia_personalidad",
  "idiomas",
  "equipo",
  "monedas",
] as const;

const COL = { x: 405.5, w: 186 } as const;

/** Marcos verticales [y, alto] de cada caja de la columna. */
const MARCOS = {
  aspecto: [10, 96],
  historia: [114, 200],
  idiomas: [322, 59],
  equipo: [389, 266],
  monedas: [663, 100],
} as const satisfies Record<string, readonly [number, number]>;

const MONEDAS: readonly { clave: ClaveCampo; sigla: string; nombre: string }[] = [
  { clave: "pc", sigla: "PC", nombre: "cobre" },
  { clave: "pp", sigla: "PP", nombre: "plata" },
  { clave: "pe", sigla: "PE", nombre: "electro" },
  { clave: "po", sigla: "PO", nombre: "oro" },
  { clave: "ppt", sigla: "PPT", nombre: "platino" },
];

const bbox = (clave: ClaveCampo): Bbox => CAMPOS_POR_CLAVE[clave].bbox;

function Marco({ marco, titulo }: { marco: readonly [number, number]; titulo: string }) {
  const [y, h] = marco;
  return (
    <>
      <Caja x={COL.x} y={y} w={COL.w} h={h} bisel={6} doble />
      <Encabezado x={COL.x} y={y} w={COL.w} texto={titulo} tamano={7} base={11} />
    </>
  );
}

function AreaPuntos({ clave }: { clave: ClaveCampo }) {
  const [x, y, w, h] = bbox(clave);
  return (
    <g {...decorativo}>
      <Reticula x={x} y={y} w={w} h={h} />
    </g>
  );
}

function Separador({ y }: { y: number }) {
  const x1 = COL.x + 6;
  const x2 = COL.x + COL.w - 6;
  return (
    <g {...decorativo}>
      <path d={`M${r2(x1)},${r2(y)} H${r2(x2)}`} style={trazoSuave(0.7)} />
      <path d={rutaRombo(x1, y, 2, 2)} style={rellenoLinea} />
      <path d={rutaRombo(x2, y, 2, 2)} style={rellenoLinea} />
    </g>
  );
}

export function DecoracionColumnaDerecha2() {
  const alin = bbox("alineamiento");
  const equipo = bbox("equipo");
  const sint1 = bbox("sintonizacion_1");
  return (
    <g className="hoja-pagina2-derecha">
      <g className="hoja-aspecto">
        <Marco marco={MARCOS.aspecto} titulo="Aspecto" />
        <AreaPuntos clave="aspecto" />
      </g>

      <g className="hoja-historia">
        <Marco marco={MARCOS.historia} titulo="Historia y personalidad" />
        <AreaPuntos clave="historia_personalidad" />
        <Rotulo x={alin[0] + 0.5} y={alin[1] + alin[3] + 6.3} texto="Alineamiento" tamano={5.6} peso={600} />
      </g>

      <g className="hoja-idiomas">
        <Marco marco={MARCOS.idiomas} titulo="Idiomas" />
        <AreaPuntos clave="idiomas" />
      </g>

      <g className="hoja-equipo">
        <Marco marco={MARCOS.equipo} titulo="Equipo" />
        <AreaPuntos clave="equipo" />
        <Separador y={equipo[1] + equipo[3] + 3} />
        <Rotulo x={COL.x + 6} y={sint1[1] - 3.2} texto="Sintonización" tamano={5.2} peso={600} />
      </g>

      <g className="hoja-monedas">
        <Marco marco={MARCOS.monedas} titulo="Monedas" />
        {MONEDAS.map(({ clave, sigla, nombre }) => {
          const [x, y, w, h] = bbox(clave);
          const cx = x + w / 2;
          return (
            <g key={clave}>
              <Rotulo x={cx} y={y - 7} texto={sigla} tamano={6} peso={700} anclar="medio" />
              <Caja x={x - 2} y={y - 4} w={w + 4} h={h + 8} bisel={3} grosor={0.9} />
              <Rotulo x={cx} y={y + h + 11.5} texto={nombre} tamano={4.6} anclar="medio" mayusculas={false} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

const SECCIONES_SET: ReadonlySet<string> = new Set(SECCIONES_COLUMNA_DERECHA_2);

export function renderColumnaDerecha2(campo: Campo): ReactNode | undefined {
  if (!SECCIONES_SET.has(campo.seccion)) return undefined;
  const aria = nombreAccesible(campo);
  if (campo.tipo === "casilla") return <Marcador campo={campo} ariaLabel={aria} forma="rombo" />;
  if (campo.multilinea) return <AreaTexto campo={campo} ariaLabel={aria} tamano={7} />;
  if (campo.seccion === "monedas") return <CampoTexto campo={campo} ariaLabel={aria} numero tamano={8} />;
  return <CampoTexto campo={campo} ariaLabel={aria} linea tamano={7.5} />;
}
