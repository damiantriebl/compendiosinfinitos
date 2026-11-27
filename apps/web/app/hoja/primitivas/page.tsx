/**
 * Muestrario de las primitivas de la hoja (T4). Reproduce un fragmento de la página 1 con campos de ejemplo
 * hechos a mano, más una fila de variantes. Solo para revisar el diseño; la hoja real la arma `src/pagina/`.
 */
import type { Bbox, Campo, Forma } from "@repo/hoja";
import { HojaProvider } from "@repo/hoja";
import {
  AreaTexto,
  Banda,
  Caja,
  CampoTexto,
  CirculoAtributo,
  DefsHoja,
  Encabezado,
  EscudoCA,
  Marcador,
  Medallon,
  Reticula,
  Rotulo,
} from "@repo/hoja";

export const metadata = { title: "Primitivas de la hoja" };

/** Campo de ejemplo. */
function c(key: string, label: string, bbox: Bbox, extra: Partial<Campo> = {}): Campo {
  return {
    key,
    label,
    tipo: "texto",
    multilinea: false,
    pdfId: `demo_${key}`,
    bbox,
    pagina: 1,
    seccion: "demo",
    ...extra,
  };
}
const casilla = (key: string, label: string, bbox: Bbox, forma: Forma): Campo =>
  c(key, label, bbox, { tipo: "casilla", forma });
const area = (key: string, label: string, bbox: Bbox): Campo => c(key, label, bbox, { multilinea: true });

const RASGOS =
  "Recuperación arcana. Una vez por día, al terminar un descanso corto, recuperás espacios de conjuro gastados cuyo nivel combinado sea igual o menor a la mitad de tu nivel de mago.\n\n" +
  "Portento. Al terminar un descanso largo tirá dos d20 y anotá los resultados. Podés reemplazar cualquier tirada de ataque, salvación o prueba de característica tuya o de una criatura que veas.\n\n" +
  "Adivinación experta. Cuando lanzás un conjuro de adivinación de nivel 2 o más con un espacio, recuperás un espacio gastado de nivel inferior.\n\n" +
  "Tercer ojo. Como acción adicional elegís visión en la oscuridad, visión etérea, comprensión mayor o ver lo invisible hasta tu próximo descanso.\n\n" +
  "Este texto sigue y sigue para que la caja desborde y aparezca la marca en la esquina inferior derecha.";

const INICIAL = {
  nombre: "Ilsa Brandavel",
  trasfondo: "Sabia",
  clase: "Mago",
  especie: "Elfa",
  subclase: "Adivinación",
  nivel: "5",
  px: "6500",
  ca: "15",
  escudo: false,
  pg_actuales: "27",
  pg_max: "32",
  exito_1: true,
  exito_2: true,
  fallo_1: true,
  "fue.mod": "+1",
  "fue.puntuacion": "12",
  "fue.salvacion": "+1",
  "fue.salvacion_comp": false,
  "atletismo.comp": true,
  "extra.pericia.atletismo.comp": true,
  atletismo: "+7",
  "sab.mod": "+3",
  "sab.puntuacion": "16",
  "sab.salvacion": "+6",
  "sab.salvacion_comp": true,
  medicina: "+3",
  "percepcion.comp": true,
  "extra.pericia.percepcion.comp": true,
  percepcion: "+9",
  "perspicacia.comp": true,
  perspicacia: "+6",
  inspiracion_heroica: true,
  iniciativa: "+2",
  velocidad: "9 m",
  tamano: "M",
  percepcion_pasiva: "19",
  rasgos_clase_col1: RASGOS,
  rasgos_clase_col2: "Lanzamiento de conjuros. Inteligencia como aptitud mágica.",
  atributos_especie: "Visión en la oscuridad 18 m.\nAscendencia feérica.\nTrance.",
  dotes: "Alerta\nIniciado en la magia (clérigo)",
  armadura_ligera: true,
  armas: "Armas sencillas",
  herramientas: "Útiles de caligrafía",
  m_lleno: true,
  r_lleno: true,
  m_peri: true,
  "extra.pericia.m_peri": true,
  r_peri: true,
  "extra.pericia.r_peri": true,
};

/** Tarjeta de atributo con salvación y habilidades. */
function TarjetaAtributo({
  x,
  y,
  nombre,
  abrev,
  habilidades,
}: {
  x: number;
  y: number;
  nombre: string;
  abrev: string;
  habilidades: [string, string][];
}) {
  const w = 96;
  const filas = 1 + habilidades.length;
  const h = 72 + filas * 14;
  const cx = x + 28;
  const cy = y + 44;
  return {
    svg: (
      <g key={abrev}>
        <Caja x={x} y={y} w={w} h={h} />
        <Encabezado x={x} y={y} w={w} texto={nombre} />
        <CirculoAtributo cx={cx} cy={cy} r={16} caja={[x + 54, y + 36, 22, 19]} />
        <Rotulo x={x + 65} y={y + 62} texto="Puntuación" tamano={4.5} anclar="medio" />
        <path d={`M${x + 6},${y + 68} H${x + w - 6}`} style={{ stroke: "var(--hoja-linea-suave)", strokeWidth: 0.6 }} />
        <Rotulo x={x + 35} y={y + 80.2} texto="Tirada de salvación" tamano={4.4} peso={600} />
        {habilidades.map(([, etiqueta], i) => (
          <Rotulo key={etiqueta} x={x + 35} y={y + 94.2 + i * 14} texto={etiqueta} mayusculas={false} />
        ))}
      </g>
    ),
    controles: (
      <div key={abrev}>
        <CampoTexto campo={c(`${abrev}.mod`, `Modificador de ${nombre}`, [cx - 13, cy - 12, 26, 24])} numero />
        <CampoTexto
          campo={c(`${abrev}.puntuacion`, `Puntuación de ${nombre}`, [x + 54, y + 36, 22, 19])}
          numero
          tamano={9}
        />
        <Marcador
          campo={casilla(`${abrev}.salvacion_comp`, `Competencia en salvación de ${nombre}`, [x + 7, y + 74, 7, 7], "circulo")}
        />
        <CampoTexto
          campo={c(`${abrev}.salvacion`, `Salvación de ${nombre}`, [x + 16, y + 72, 17, 11])}
          numero
          linea
          tamano={7}
        />
        {habilidades.map(([key, etiqueta], i) => (
          <div key={key}>
            <Marcador
              campo={casilla(`${key}.comp`, `Competencia en ${etiqueta}`, [x + 7, y + 88 + i * 14, 7, 7], "circulo")}
              triestado
            />
            <CampoTexto
              campo={c(key, etiqueta, [x + 16, y + 86 + i * 14, 17, 11])}
              numero
              linea
              tamano={7}
            />
          </div>
        ))}
      </div>
    ),
  };
}

const RAPIDAS: [string, string][] = [
  ["iniciativa", "Iniciativa"],
  ["velocidad", "Velocidad"],
  ["tamano", "Tamaño"],
  ["percepcion_pasiva", "Percepción pasiva"],
];

export default function PrimitivasPage() {
  const fue = TarjetaAtributo({ x: 16, y: 118, nombre: "Fuerza", abrev: "fue", habilidades: [["atletismo", "Atletismo"]] });
  const sab = TarjetaAtributo({
    x: 118,
    y: 118,
    nombre: "Sabiduría",
    abrev: "sab",
    habilidades: [
      ["medicina", "Medicina"],
      ["percepcion", "Percepción"],
      ["perspicacia", "Perspicacia"],
    ],
  });

  return (
    <main className="hoja" style={{ background: "#e7e5e0", minHeight: "100vh", padding: "24px 16px" }}>
      <h1 style={{ font: "600 14px/1.4 var(--hoja-fuente), sans-serif", maxWidth: 860, margin: "0 auto 12px" }}>
        Primitivas de la hoja
      </h1>
      <HojaProvider inicial={INICIAL}>
        <div style={{ maxWidth: 860, margin: "0 auto", boxShadow: "0 1px 4px rgb(0 0 0 / 0.18)" }}>
          <section className="hoja-pagina" aria-label="Muestrario de primitivas">
            <svg
              viewBox="0 0 603.12 774"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
              aria-hidden
            >
              <DefsHoja />

              {/* Identidad */}
              <Caja x={16} y={10} w={234} h={84} doble />
              <path d="M26,30 H244 M26,56 H136 M142,56 H244 M26,82 H136 M142,82 H244" style={{ stroke: "var(--hoja-linea)", strokeWidth: 0.8 }} />
              <Rotulo x={26} y={37.5} texto="Nombre del personaje" />
              <Rotulo x={26} y={63.5} texto="Trasfondo" />
              <Rotulo x={142} y={63.5} texto="Clase" />
              <Rotulo x={26} y={89.5} texto="Especie" />
              <Rotulo x={142} y={89.5} texto="Subclase" />

              {/* Nivel / PX */}
              <Medallon x={256} y={11} w={50} h={80} divisor={0.62} />
              <Caja x={267} y={26} w={28} h={17} bisel={2.5} grosor={1} />
              <Rotulo x={281} y={51} texto="Nivel" anclar="medio" />
              <Rotulo x={281} y={80} texto="PX" anclar="medio" />

              {/* Clase de armadura */}
              <EscudoCA x={312} y={10} w={54} h={84} />
              <Rotulo x={339} y={22} texto="Clase de" tamano={5.5} peso={700} anclar="medio" />
              <Rotulo x={339} y={28.5} texto="armadura" tamano={5.5} peso={700} anclar="medio" />
              <Rotulo x={339} y={67} texto="Escudo" tamano={4.8} anclar="medio" />

              {/* Puntos de golpe */}
              <Caja x={372} y={10} w={112} h={84} />
              <Encabezado x={372} y={10} w={112} texto="Puntos de golpe" tamano={7} />
              <path d="M436,34 V86" style={{ stroke: "var(--hoja-linea-suave)", strokeWidth: 0.6 }} />
              <Rotulo x={405} y={80} texto="Actuales" anclar="medio" />
              <Rotulo x={460} y={56} texto="Temp" anclar="medio" />
              <Rotulo x={460} y={82} texto="Máx." anclar="medio" />

              {/* Muerte */}
              <Caja x={490} y={10} w={98} h={84} />
              <Encabezado x={490} y={10} w={98} texto={"T.S. contra\nmuerte"} tamano={6.5} />
              <Rotulo x={498} y={56} texto="Éxitos" />
              <Rotulo x={498} y={78} texto="Fallos" />

              <Banda x={14} y={99} w={575} h={14} />

              {/* Atributos */}
              {fue.svg}
              {sab.svg}

              {/* Inspiración heroica */}
              <Caja x={16} y={262} w={96} h={52} />
              <Encabezado x={16} y={262} w={96} texto={"Inspiración\nheroica"} tamano={6.5} />

              {/* Stats rápidas */}
              {RAPIDAS.map(([key, etiqueta], i) => {
                const x = 222 + i * 93;
                return (
                  <g key={key}>
                    <Caja x={x} y={118} w={88} h={42} />
                    <Encabezado x={x} y={118} w={88} texto={etiqueta} tamano={i === 3 ? 5.8 : 6.5} remate={false} />
                    <Caja x={x + 25} y={135} w={38} h={20} bisel={3} grosor={1} />
                  </g>
                );
              })}

              {/* Rasgos de clase */}
              <Caja x={222} y={166} w={367} h={150} doble />
              <Encabezado x={222} y={166} w={367} texto="Rasgos de clase" />
              <Reticula x={228} y={186} w={355} h={124} tipo="rejilla" />
              <path d="M405.5,186 V310" style={{ stroke: "var(--hoja-linea)", strokeWidth: 0.8 }} />

              {/* Entrenamiento */}
              <Caja x={16} y={322} w={198} h={122} />
              <Encabezado x={16} y={322} w={198} texto="Entrenamiento y competencias" tamano={6.5} />
              <Rotulo x={22} y={352} texto="Armaduras" />
              {["Ligeras", "Medias", "Pesadas", "Escudos"].map((t, i) => (
                <Rotulo key={t} x={86 + i * 31} y={352} texto={t} tamano={5} mayusculas={false} />
              ))}
              <Rotulo x={22} y={366} texto="Armas" />
              <Caja x={22} y={369} w={186} h={42} bisel={3} grosor={0.8} />
              <Reticula x={24} y={371} w={182} h={38} tipo="puntos" />
              <Rotulo x={22} y={424} texto="Herramientas" />

              {/* Especie y dotes */}
              <Caja x={222} y={322} w={180} h={122} />
              <Encabezado x={222} y={322} w={180} texto="Atributos de especie" tamano={7} />
              <Reticula x={228} y={342} w={168} h={96} tipo="puntos" />
              <Caja x={409} y={322} w={180} h={122} />
              <Encabezado x={409} y={322} w={180} texto="Dotes" tamano={7} />

              {/* Muestrario de variantes */}
              <Banda x={14} y={452} w={575} h={10} cartela={0} />
              <Rotulo x={301.56} y={478} texto="Variantes" tamano={7} peso={700} anclar="medio" />
              <Caja x={20} y={490} w={80} h={56} bisel={0} />
              <Rotulo x={60} y={556} texto="bisel 0" anclar="medio" mayusculas={false} />
              <Caja x={110} y={490} w={80} h={56} bisel={3} />
              <Rotulo x={150} y={556} texto="bisel 3" anclar="medio" mayusculas={false} />
              <Caja x={200} y={490} w={80} h={56} bisel={9} doble grosor={1.5} />
              <Rotulo x={240} y={556} texto="bisel 9, doble, 1,5 pt" anclar="medio" mayusculas={false} />
              <Medallon x={298} y={488} w={44} h={60} />
              <Rotulo x={320} y={556} texto="medallón" anclar="medio" mayusculas={false} />
              <EscudoCA x={356} y={490} w={40} h={56} doble={false} />
              <Rotulo x={376} y={556} texto="escudo simple" anclar="medio" mayusculas={false} />
              <CirculoAtributo cx={430} cy={518} r={20} caja={null} />
              <Rotulo x={430} y={556} texto="círculo sin caja" anclar="medio" mayusculas={false} />
              <Caja x={470} y={490} w={52} h={56} bisel={3} grosor={0.8} />
              <Reticula x={472} y={492} w={48} h={52} tipo="rejilla" />
              <Caja x={530} y={490} w={56} h={56} bisel={3} grosor={0.8} />
              <Reticula x={532} y={492} w={52} h={52} tipo="puntos" />
              <Rotulo x={528} y={556} texto="rejilla y puntos" anclar="medio" mayusculas={false} />

              <Rotulo x={20} y={580} texto="Marcadores: vacío, marcado, pericia; foco con Tab" tamano={5.5} />
            </svg>

            {/* Capa de controles */}
            <div style={{ position: "absolute", inset: 0 }}>
              <CampoTexto campo={c("nombre", "Nombre del personaje", [26, 18, 218, 12])} tamano={9} />
              <CampoTexto campo={c("trasfondo", "Trasfondo", [26, 44, 110, 12])} />
              <CampoTexto campo={c("clase", "Clase", [142, 44, 102, 12])} />
              <CampoTexto campo={c("especie", "Especie", [26, 70, 110, 12])} />
              <CampoTexto campo={c("subclase", "Subclase", [142, 70, 102, 12])} />

              <CampoTexto campo={c("nivel", "Nivel", [267, 26, 28, 17])} numero />
              <CampoTexto campo={c("px", "Puntos de experiencia", [264, 62, 34, 12])} numero tamano={7} linea />

              <CampoTexto campo={c("ca", "Clase de armadura", [322, 33, 34, 24])} numero tamano={15} />
              <Marcador campo={casilla("escudo", "Escudo", [335.5, 72, 7, 7], "rombo")} />

              <CampoTexto campo={c("pg_actuales", "Puntos de golpe actuales", [380, 36, 50, 34])} numero tamano={18} />
              <CampoTexto campo={c("pg_temp", "Puntos de golpe temporales", [442, 36, 36, 13])} numero linea tamano={8} />
              <CampoTexto campo={c("pg_max", "Puntos de golpe máximos", [442, 62, 36, 13])} numero linea tamano={8} />

              {[1, 2, 3].map((n) => (
                <Marcador key={`e${n}`} campo={casilla(`exito_${n}`, `Éxito ${n}`, [538 + (n - 1) * 13, 44, 8, 8], "rombo")} />
              ))}
              {[1, 2, 3].map((n) => (
                <Marcador key={`f${n}`} campo={casilla(`fallo_${n}`, `Fallo ${n}`, [538 + (n - 1) * 13, 66, 8, 8], "rombo")} />
              ))}

              {fue.controles}
              {sab.controles}

              <Marcador campo={casilla("inspiracion_heroica", "Inspiración heroica", [58, 292, 12, 12], "rombo")} />

              {RAPIDAS.map(([key, etiqueta], i) => (
                <CampoTexto
                  key={key}
                  campo={c(key, etiqueta, [222 + i * 93 + 25, 135, 38, 20])}
                  numero
                  tamano={10}
                />
              ))}

              <AreaTexto campo={area("rasgos_clase_col1", "Rasgos de clase, columna 1", [228, 186, 175, 124])} />
              <AreaTexto campo={area("rasgos_clase_col2", "Rasgos de clase, columna 2", [408, 186, 175, 124])} />

              {["armadura_ligera", "armadura_media", "armadura_pesada", "armadura_escudos"].map((key, i) => (
                <Marcador key={key} campo={casilla(key, key.replace("armadura_", "Armadura "), [77 + i * 31, 346, 7, 7], "rombo")} />
              ))}
              <AreaTexto campo={area("armas", "Armas", [24, 371, 182, 38])} />
              <CampoTexto campo={c("herramientas", "Herramientas", [22, 428, 186, 12])} linea />

              <AreaTexto campo={area("atributos_especie", "Atributos de especie", [228, 342, 168, 96])} />
              <AreaTexto campo={area("dotes", "Dotes", [415, 342, 168, 96])} linea />

              <Marcador campo={casilla("m_vacio", "Círculo vacío", [20, 588, 8, 8], "circulo")} />
              <Marcador campo={casilla("m_lleno", "Círculo marcado", [34, 588, 8, 8], "circulo")} />
              <Marcador campo={casilla("m_peri", "Círculo con pericia", [48, 588, 8, 8], "circulo")} triestado />
              <Marcador campo={casilla("r_vacio", "Rombo vacío", [70, 588, 8, 8], "rombo")} />
              <Marcador campo={casilla("r_lleno", "Rombo marcado", [84, 588, 8, 8], "rombo")} />
              <Marcador campo={casilla("r_peri", "Rombo con pericia", [98, 588, 8, 8], "rombo")} triestado />
            </div>
          </section>
        </div>
      </HojaProvider>
    </main>
  );
}
