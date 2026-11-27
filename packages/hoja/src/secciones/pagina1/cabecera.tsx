/**
 * Cabecera de la página 1 (T5): identidad, nivel/PX, clase de armadura, puntos de golpe, dados de golpe,
 * tiradas de salvación contra muerte y la banda divisoria.
 *
 * - `DecoracionCabecera`: fragmento SVG en pt para el `<svg>` de la página 1 (sin `DefsHoja`).
 * - `renderCabecera`: render por campo para `CapaControles`; `undefined` fuera de estas secciones.
 *
 * Toda la geometría sale de los bbox del mapa (ver `CAMPOS_POR_CLAVE`) medidos contra `ov-1.png`.
 * Sin directiva "use client": la decoración sirve en server components; los controles se usan dentro
 * de `CapaControles`, que ya es cliente.
 */
import type { ReactNode } from "react";
import { useCampo } from "../../estado";
import { posicion } from "../../medidas";
import { nombreAccesible } from "../../pagina/CapaControles";
import { Banda, Caja, Encabezado, EscudoCA, Medallon, Rotulo } from "../../primitivas/decoracion";
import { CampoTexto } from "../../primitivas/campo-texto";
import { Marcador } from "../../primitivas/marcador";
import {
  decorativo,
  r2,
  rellenoLinea,
  rellenoPapel,
  rutaRombo,
  trazoLinea,
  trazoSuave,
} from "../../primitivas/svg-comun";
import type { Bbox, Campo } from "../../tipos";

/** Secciones del mapa que dibuja y controla la cabecera. */
export const SECCIONES_CABECERA = [
  "identidad",
  "defensa",
  "puntos_de_golpe",
  "dados_de_golpe",
  "ts_contra_muerte",
] as const;

/** Clave (dato de la app, sin campo en el PDF) del rombo «Escudo» bajo la clase de armadura. */
export const CLAVE_ESCUDO = "extra.escudo";

/* ------------------------------------------------------------- geometría */

/** Marco general de la cabecera (pt). */
const ARRIBA = 10;
const ABAJO = 85;

/** Bloque de identidad: de la orilla izquierda hasta meterse bajo el medallón. */
const IDENTIDAD = { x: 12, w: 246 } as const;
/** Medallón de nivel / PX. */
const MEDALLON = { x: 249, y: 11.5, w: 56, h: 73 } as const;
/** Escudo de clase de armadura. */
const ESCUDO = { x: 312, y: ARRIBA, w: 56, h: 77 } as const;
/** Caja de puntos de golpe + dados de golpe + muerte, con sus dos divisiones. */
const VITALES = { x: 373, w: 221, div1: 487, div2: 537 } as const;
/** Rombo del escudo (dibujo y control extra). */
const ROMBO_ESCUDO: Bbox = [336, 72, 8, 8];

/** Líneas de escritura del bloque de identidad: [x1, x2, y] y su rótulo debajo. */
const LINEAS_IDENTIDAD: { x1: number; x2: number; y: number; rotulo: string }[] = [
  { x1: 25, x2: 250, y: 30.5, rotulo: "Nombre del personaje" },
  { x1: 25, x2: 143, y: 51.5, rotulo: "Trasfondo" },
  { x1: 148, x2: 250, y: 51.5, rotulo: "Clase" },
  { x1: 25, x2: 143, y: 72.5, rotulo: "Especie" },
  { x1: 148, x2: 250, y: 72.5, rotulo: "Subclase" },
];

/** Separación entre la línea de escritura y la línea base del rótulo. */
const BAJO_LINEA = 6.3;

/* ------------------------------------------------------------ decoración */

/** Remate de esquina propio: arco cóncavo hacia adentro con un rombo sobre el vértice. */
function RemateEsquina({ x, y, lado }: { x: number; y: number; lado: 1 | -1 }) {
  const a = 13;
  return (
    <g {...decorativo}>
      <path
        d={`M${r2(x + lado * 2.5)},${r2(y + a)} Q${r2(x + lado * a * 0.95)},${r2(y + a * 0.95)} ${r2(x + lado * a)},${r2(y + 2.5)}`}
        style={trazoSuave(0.7)}
      />
      <path d={rutaRombo(x, y, 8, 8)} style={{ ...trazoLinea(1), ...rellenoPapel }} />
      <path d={rutaRombo(x, y, 3, 3)} style={rellenoLinea} />
    </g>
  );
}

const linea = (x1: number, x2: number, y: number, grosor = 0.8) => (
  <path d={`M${r2(x1)},${r2(y)} H${r2(x2)}`} style={trazoLinea(grosor)} />
);

/** Fragmento SVG de la cabecera de la página 1. Va dentro del `<svg>` de la página, después de `DefsHoja`. */
export function DecoracionCabecera() {
  const alto = ABAJO - ARRIBA;
  const muerteCx = (VITALES.div2 + VITALES.x + VITALES.w) / 2;
  return (
    <g className="hoja-cabecera" {...decorativo}>
      {/* ---------------- Identidad */}
      <Caja x={IDENTIDAD.x} y={ARRIBA} w={IDENTIDAD.w} h={alto} doble bisel={6} />
      <RemateEsquina x={IDENTIDAD.x} y={ARRIBA} lado={1} />
      {LINEAS_IDENTIDAD.map((l) => (
        <g key={l.rotulo}>
          {linea(l.x1, l.x2, l.y)}
          <Rotulo x={l.x1 + 0.5} y={l.y + BAJO_LINEA} texto={l.rotulo} tamano={5.8} peso={600} />
        </g>
      ))}

      {/* ---------------- Nivel / PX (tapa el borde derecho de la identidad) */}
      <Medallon x={MEDALLON.x} y={MEDALLON.y} w={MEDALLON.w} h={MEDALLON.h} divisor={0.605} />
      <Caja x={261} y={26.5} w={30} h={20} bisel={3} grosor={0.9} />
      <Rotulo x={277} y={53} texto="Nivel" tamano={5.6} peso={600} anclar="medio" />
      {linea(260, 294, 69.5, 0.7)}
      <Rotulo x={277} y={75.6} texto="PX" tamano={5.6} peso={600} anclar="medio" />

      {/* ---------------- Clase de armadura */}
      <EscudoCA x={ESCUDO.x} y={ESCUDO.y} w={ESCUDO.w} h={ESCUDO.h} />
      <Rotulo x={340} y={20.6} texto="Clase de" tamano={6.1} peso={700} anclar="medio" />
      <Rotulo x={340} y={27.2} texto="Armadura" tamano={6.1} peso={700} anclar="medio" />
      <Caja x={318} y={29} w={41} h={28} bisel={3} grosor={0.7} />
      <Rotulo x={340} y={67.6} texto="Escudo" tamano={5} anclar="medio" />
      <path
        d={rutaRombo(ROMBO_ESCUDO[0] + 4, ROMBO_ESCUDO[1] + 4, 8, 8)}
        style={{ ...trazoLinea(0.9), ...rellenoPapel, stroke: "var(--hoja-tinta)" }}
      />

      {/* ---------------- Puntos de golpe · Dados de golpe · Muerte */}
      <Caja x={VITALES.x} y={ARRIBA} w={VITALES.w} h={alto} doble bisel={6} />
      <RemateEsquina x={VITALES.x + VITALES.w} y={ARRIBA} lado={-1} />
      {[VITALES.div1, VITALES.div2].map((x) => (
        <g key={x}>
          <path d={`M${x},${ARRIBA + 2.5} V${ABAJO - 2.5}`} style={trazoLinea(1)} />
          <path d={rutaRombo(x, ABAJO, 4, 4)} style={rellenoLinea} />
        </g>
      ))}

      <Encabezado x={VITALES.x} y={ARRIBA} w={VITALES.div1 - VITALES.x} texto="Puntos de golpe" tamano={8} />
      <path d={`M432.5,${ARRIBA + 24} V79`} style={trazoSuave(0.7)} />
      {linea(379, 427, 72)}
      <Rotulo x={379.5} y={78.3} texto="Actuales" tamano={5.6} peso={600} />
      {linea(438, 482, 50)}
      <Rotulo x={438.5} y={56.3} texto="Temp" tamano={5.6} peso={600} />
      {linea(438, 482, 72)}
      <Rotulo x={438.5} y={78.3} texto="Máx." tamano={5.6} peso={600} />

      <Encabezado
        x={VITALES.div1}
        y={ARRIBA}
        w={VITALES.div2 - VITALES.div1}
        texto={"Dados de\ngolpe"}
        tamano={6.3}
        base={10}
      />
      {linea(490, 534, 50)}
      <Rotulo x={491} y={56.3} texto="Gastados" tamano={5.6} peso={600} />
      {linea(490, 534, 72)}
      <Rotulo x={491} y={78.3} texto="Máx." tamano={5.6} peso={600} />

      <Encabezado
        x={VITALES.div2}
        y={ARRIBA}
        w={VITALES.x + VITALES.w - VITALES.div2}
        texto={"T.S.\ncontra\nmuerte"}
        tamano={6.1}
        base={8.8}
      />
      {/* cadena que une los rombos de éxitos y de fallos */}
      {[45, 67].map((y) => (
        <g key={y}>
          <path d={`M541,${y} H573`} style={trazoSuave(0.8)} />
          <path d={rutaRombo(578, y, 3, 3)} style={rellenoLinea} />
        </g>
      ))}
      <Rotulo x={muerteCx - 1.5} y={56.3} texto="Éxitos" tamano={5.6} peso={600} anclar="medio" />
      <Rotulo x={muerteCx - 1.5} y={78.3} texto="Fallos" tamano={5.6} peso={600} anclar="medio" />

      {/* ---------------- Banda divisoria (y ≈ 89–101) */}
      <Banda x={8} y={89.5} w={587} h={12} cartela={150} />
    </g>
  );
}

/* --------------------------------------------------------------- controles */

/** Rombo «Escudo» de la clase de armadura: casilla real sin `data-pdf-id` (no existe en el PDF). */
function MarcadorEscudo() {
  const [valor, setValor] = useCampo(CLAVE_ESCUDO);
  const marcado = valor === true;
  return (
    <span className="hoja-marcador" data-forma="rombo" data-estado={marcado ? 1 : 0} style={posicion(ROMBO_ESCUDO)}>
      <input
        type="checkbox"
        name={CLAVE_ESCUDO}
        aria-label="Escudo"
        checked={marcado}
        onChange={() => setValor(!marcado)}
        className="hoja-control hoja-marcador__input"
      />
      <span className="hoja-marcador__dibujo" aria-hidden />
    </span>
  );
}

const SECCIONES = new Set<string>(SECCIONES_CABECERA);

/** Cuerpo de letra (pt) de los campos de texto de la cabecera. */
const TAMANO: Record<string, number> = {
  nombre: 9.5,
  nivel: 12,
  px: 7.5,
  ca: 17,
  pg_actuales: 18,
};

/** Controles de la cabecera. Devuelve `undefined` para campos de otras secciones (control genérico). */
export function renderCabecera(campo: Campo): ReactNode | undefined {
  if (!SECCIONES.has(campo.seccion)) return undefined;
  const aria = nombreAccesible(campo);
  if (campo.tipo === "casilla") {
    return <Marcador campo={campo} ariaLabel={aria} forma="rombo" />;
  }
  const tamano = TAMANO[campo.key];
  if (campo.seccion === "identidad" && campo.key !== "nivel" && campo.key !== "px") {
    return <CampoTexto campo={campo} ariaLabel={aria} tamano={tamano ?? 8.5} />;
  }
  const control = <CampoTexto campo={campo} ariaLabel={aria} numero tamano={tamano ?? 9} />;
  if (campo.key === "ca") {
    return (
      <>
        {control}
        <MarcadorEscudo />
      </>
    );
  }
  return control;
}
