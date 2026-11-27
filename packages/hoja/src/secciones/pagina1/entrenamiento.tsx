"use client";

/**
 * Página 1, pie de las columnas izquierda y media: «Entrenamiento y competencias con equipo».
 * Armaduras (4 rombos con su nombre), Armas (área) y Herramientas (línea).
 *
 * El marco se midió sobre ov-1.png; los rótulos se ubican a partir de los bbox del mapa.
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

export const SECCIONES_ENTRENAMIENTO = ["entrenamiento_equipo"] as const;

const MARCO: Bbox = [11.5, 617.5, 198, 146];

const ARMADURAS: readonly { clave: ClaveCampo; nombre: string }[] = [
  { clave: "armadura_ligera", nombre: "Ligeras" },
  { clave: "armadura_media", nombre: "Medias" },
  { clave: "armadura_pesada", nombre: "Pesadas" },
  { clave: "escudos", nombre: "Escudos" },
];

const bbox = (clave: ClaveCampo): Bbox => CAMPOS_POR_CLAVE[clave].bbox;

/** Recorta un área al interior del marco (algunos campos del mapa pisan el borde). */
const dentro = ([bx, by, bw, bh]: Bbox): Bbox => {
  const x0 = Math.max(bx, MARCO[0] + 4.5);
  const x1 = Math.min(bx + bw, MARCO[0] + MARCO[2] - 4.5);
  return [x0, by, x1 - x0, bh];
};

/** Filete con rombitos en las puntas, de borde a borde del marco. */
function Separador({ y }: { y: number }) {
  const [x, , w] = MARCO;
  return (
    <g {...decorativo}>
      <path d={`M${r2(x + 5)},${r2(y)} H${r2(x + w - 5)}`} style={trazoSuave(0.7)} />
      <path d={rutaRombo(x + 5, y, 2, 2)} style={rellenoLinea} />
      <path d={rutaRombo(x + w - 5, y, 2, 2)} style={rellenoLinea} />
    </g>
  );
}

export function DecoracionEntrenamiento() {
  const [x, y, w, h] = MARCO;
  const armas = dentro(bbox("armas"));
  const herr = dentro(bbox("herramientas"));
  const rombo = bbox("armadura_ligera");
  const baseArmaduras = rombo[1] + rombo[3] / 2 + 1.9;
  return (
    <g className="hoja-entrenamiento">
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto="Entrenamiento y competencias con equipo" tamano={5.6} base={10.5} />

      <Rotulo x={x + 5} y={baseArmaduras} texto="Armaduras" tamano={5} peso={600} />
      {ARMADURAS.map(({ clave, nombre }) => {
        const [bx, , bw] = bbox(clave);
        return <Rotulo key={clave} x={bx + bw + 1.8} y={baseArmaduras} texto={nombre} tamano={4.8} mayusculas={false} />;
      })}

      <Separador y={armas[1] - 9} />
      <Rotulo x={x + 5} y={armas[1] - 2} texto="Armas" tamano={5} peso={600} />
      <g {...decorativo}>
        <Reticula x={armas[0]} y={armas[1]} w={armas[2]} h={armas[3]} />
        <rect x={armas[0]} y={armas[1]} width={armas[2]} height={armas[3]} style={trazoSuave(0.6)} />
      </g>

      <Separador y={herr[1] - 9} />
      <Rotulo x={x + 5} y={herr[1] - 2} texto="Herramientas" tamano={5} peso={600} />
      <rect {...decorativo} x={herr[0]} y={herr[1]} width={herr[2]} height={herr[3]} style={trazoSuave(0.6)} />
    </g>
  );
}

const SECCIONES_SET: ReadonlySet<string> = new Set(SECCIONES_ENTRENAMIENTO);

/** Armaduras: rombo. Armas: área de texto. Herramientas: texto de una línea. */
export function renderEntrenamiento(campo: Campo): ReactNode | undefined {
  if (!SECCIONES_SET.has(campo.seccion)) return undefined;
  const aria = nombreAccesible(campo);
  if (campo.tipo === "casilla") return <Marcador campo={campo} ariaLabel={aria} forma="rombo" />;
  if (campo.multilinea) return <AreaTexto campo={campo} ariaLabel={aria} tamano={7} />;
  return <CampoTexto campo={campo} ariaLabel={aria} tamano={7.5} />;
}
