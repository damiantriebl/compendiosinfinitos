"use client";

/**
 * Página 2, columna principal: aptitud mágica (atributo + 3 cajas), espacios de conjuro (niveles 1–9 con total y
 * rombos de gastados) y la tabla «Trucos y conjuros preparados» (30 filas).
 *
 * No hay overlay de referencia de esta página: los marcos se apoyan en los bbox del mapa y en el brief.
 */
import type { ReactNode } from "react";
import { CAMPOS_POR_CLAVE, type ClaveCampo } from "../../generado/campos.gen";
import { nombreAccesible } from "../../pagina/CapaControles";
import { CampoTexto } from "../../primitivas/campo-texto";
import { Caja, Encabezado, Rotulo } from "../../primitivas/decoracion";
import { Marcador } from "../../primitivas/marcador";
import { decorativo, r2, rellenoLinea, rutaRombo, trazoLinea, trazoSuave } from "../../primitivas/svg-comun";
import type { Bbox, Campo } from "../../tipos";

export const SECCIONES_CONJUROS = ["aptitud_magica", "espacios_de_conjuro", "trucos_y_conjuros"] as const;

/* ------------------------------------------------------------- geometría */

/** Bloque superior (aptitud + espacios) y divisor entre ambos. */
const MARCO_MAGIA: Bbox = [11.5, 10, 388, 121];
const DIVISOR_MAGIA = 160;
const MARCO_TABLA: Bbox = [11.5, 139, 388, 626];

const CAJAS_APTITUD: readonly { clave: ClaveCampo; rotulo: string }[] = [
  { clave: "mod_aptitud_magica", rotulo: "Modificador por\naptitud mágica" },
  { clave: "cd_salvacion_conjuros", rotulo: "CD de salvación\nde conjuros" },
  { clave: "bonif_ataque_conjuros", rotulo: "Bonificador de\nataque de conjuros" },
];

/** Columnas de la tabla: celda de la fila, rótulo (un `\n` lo parte) y si va centrado sobre la celda. */
const COLUMNAS_CONJUROS: readonly { celda: string; titulo: string; centro?: boolean }[] = [
  { celda: "nivel", titulo: "Nivel", centro: true },
  { celda: "nombre", titulo: "Nombre" },
  { celda: "tiempo_lanzamiento", titulo: "Tiempo\nde lanz." },
  { celda: "alcance", titulo: "Alcance" },
  { celda: "concentracion", titulo: "C", centro: true },
  { celda: "ritual", titulo: "R", centro: true },
  { celda: "material", titulo: "M", centro: true },
  { celda: "notas", titulo: "Notas" },
];

const bbox = (clave: string): Bbox => {
  const campo = CAMPOS_POR_CLAVE[clave as ClaveCampo];
  if (!campo) throw new Error(`Campo inexistente en el mapa: ${clave}`);
  return campo.bbox;
};

/* ------------------------------------------------------------ decoración */

/** Varias líneas de rótulo apiladas a partir de una línea base. */
function RotuloLineas({ x, y, texto, tamano, peso = 500, mayusculas = true, anclar = "inicio" }: {
  x: number;
  y: number;
  texto: string;
  tamano: number;
  peso?: 400 | 500 | 600 | 700;
  mayusculas?: boolean;
  anclar?: "inicio" | "medio";
}) {
  return (
    <>
      {texto.split("\n").map((l, i) => (
        <Rotulo
          key={l}
          x={x}
          y={y + i * tamano * 1.15}
          texto={l}
          tamano={tamano}
          peso={peso}
          mayusculas={mayusculas}
          anclar={anclar}
        />
      ))}
    </>
  );
}

function BloqueMagia() {
  const [x, y, w, h] = MARCO_MAGIA;
  const apt = bbox("aptitud_magica");
  const xEsp = DIVISOR_MAGIA;
  const wEsp = x + w - xEsp;
  const t1 = bbox("nivel_1.total");
  const yCabeza = t1[1] - 4;
  return (
    <g className="hoja-magia">
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />

      {/* aptitud mágica: atributo sobre línea, rótulo debajo */}
      <path {...decorativo} d={`M${apt[0]},${r2(apt[1] + apt[3])} H${r2(apt[0] + apt[2])}`} style={trazoLinea(0.8)} />
      <Rotulo x={apt[0] + 0.5} y={apt[1] + apt[3] + 6.3} texto="Aptitud mágica" tamano={5.8} peso={700} />
      {CAJAS_APTITUD.map(({ clave, rotulo }) => {
        const [bx, by, bw, bh] = bbox(clave);
        return (
          <g key={clave}>
            <Caja x={bx - 1.5} y={by - 0.5} w={bw + 3} h={bh + 1} bisel={3} grosor={1} opaca />
            <RotuloLineas x={bx + bw + 5} y={by + bh / 2 - 0.6} texto={rotulo} tamano={5} peso={600} />
          </g>
        );
      })}

      {/* espacios de conjuro */}
      <path {...decorativo} d={`M${xEsp},${y + 3} V${y + h - 3}`} style={trazoLinea(1)} />
      <path {...decorativo} d={rutaRombo(xEsp, y + h, 4, 4)} style={rellenoLinea} />
      <Encabezado x={xEsp} y={y} w={wEsp} texto="Espacios de conjuro" tamano={7.5} base={14} remate={false} />
      {[1, 4, 7].map((n) => {
        const total = bbox(`nivel_${n}.total`);
        const rombo = bbox(`nivel_${n}.gastado_1`);
        return (
          <g key={n}>
            <Rotulo x={total[0] - 1.8} y={yCabeza} texto="Niv." tamano={4.3} peso={600} anclar="fin" />
            <Rotulo x={total[0] + total[2] / 2} y={yCabeza} texto="Total" tamano={4.3} peso={600} anclar="medio" />
            <Rotulo x={rombo[0]} y={yCabeza} texto="Gastados" tamano={4.3} peso={600} />
          </g>
        );
      })}
      <g {...decorativo}>
        <path d={`M${r2(xEsp + 6)},${r2(yCabeza - 9)} H${r2(x + w - 6)}`} style={trazoSuave(0.6)} />
      </g>
      {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => {
        const [tx, ty, , th] = bbox(`nivel_${n}.total`);
        return (
          <g key={n}>
            <Rotulo x={tx - 1.8} y={ty + th / 2 + 2.2} texto={String(n)} tamano={6} peso={700} anclar="fin" />
            <path {...decorativo} d={`M${tx},${ty + th} h15`} style={trazoLinea(0.7)} />
          </g>
        );
      })}
    </g>
  );
}

function TablaConjuros() {
  const [x, y, w, h] = MARCO_TABLA;
  const yCabeza = bbox("trucos_y_conjuros.1.notas")[1] - 9;
  return (
    <g className="hoja-conjuros">
      <Caja x={x} y={y} w={w} h={h} bisel={6} doble />
      <Encabezado x={x} y={y} w={w} texto="Trucos y conjuros preparados" tamano={7.5} base={12} />
      {COLUMNAS_CONJUROS.map(({ celda, titulo, centro }) => {
        const [cx, , cw] = bbox(`trucos_y_conjuros.1.${celda}`);
        const lineas = titulo.split("\n").length;
        return (
          <RotuloLineas
            key={celda}
            x={centro ? cx + cw / 2 : cx + 1}
            y={yCabeza - (lineas - 1) * 4.9}
            texto={titulo}
            tamano={4.3}
            peso={600}
            anclar={centro ? "medio" : "inicio"}
          />
        );
      })}
      <g {...decorativo}>
        <path d={`M${r2(x + 6)},${r2(yCabeza + 2.5)} H${r2(x + w - 6)}`} style={trazoSuave(0.6)} />
        <path d={rutaRombo(x + 6, yCabeza + 2.5, 2, 2)} style={rellenoLinea} />
        <path d={rutaRombo(x + w - 6, yCabeza + 2.5, 2, 2)} style={rellenoLinea} />
      </g>
    </g>
  );
}

export function DecoracionConjuros() {
  return (
    <g className="hoja-pagina2-conjuros">
      <BloqueMagia />
      <TablaConjuros />
    </g>
  );
}

/* -------------------------------------------------------------- controles */

const SECCIONES_SET: ReadonlySet<string> = new Set(SECCIONES_CONJUROS);

export function renderConjuros(campo: Campo): ReactNode | undefined {
  if (!SECCIONES_SET.has(campo.seccion)) return undefined;
  const aria = nombreAccesible(campo);
  if (campo.tipo === "casilla") return <Marcador campo={campo} ariaLabel={aria} forma="rombo" />;
  if (campo.seccion === "aptitud_magica") {
    return campo.key === "aptitud_magica" ? (
      <CampoTexto campo={campo} ariaLabel={aria} tamano={8.5} />
    ) : (
      <CampoTexto campo={campo} ariaLabel={aria} numero tamano={12} />
    );
  }
  if (campo.seccion === "espacios_de_conjuro") return <CampoTexto campo={campo} ariaLabel={aria} numero tamano={7.5} />;
  if (campo.key.endsWith(".nivel")) return <CampoTexto campo={campo} ariaLabel={aria} linea numero tamano={7} />;
  return <CampoTexto campo={campo} ariaLabel={aria} linea tamano={6.5} />;
}
