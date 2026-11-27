/**
 * Muestrario de las primitivas de la hoja (T4). Reproduce un fragmento de la página 1 con campos de ejemplo
 * hechos a mano, más una fila de variantes. Solo para revisar el diseño; la hoja real la arma `src/page/`.
 */
import type { Bbox, Field, Shape } from "@repo/character-sheet";
import { SheetProvider } from "@repo/character-sheet";
import {
  AbilityCircle,
  ArmorClassShield,
  Band,
  Box,
  Caption,
  Grid,
  Heading,
  Marker,
  Medallion,
  SheetDefs,
  TextArea,
  TextField,
} from "@repo/character-sheet";

export const metadata = { title: "Primitivas de la hoja" };

/** Campo de ejemplo. */
function c(key: string, label: string, bbox: Bbox, extra: Partial<Field> = {}): Field {
  return {
    key,
    label,
    type: "text",
    multiline: false,
    pdfId: `demo_${key}`,
    bbox,
    page: 1,
    section: "demo",
    ...extra,
  };
}
const checkbox = (key: string, label: string, bbox: Bbox, shape: Shape): Field =>
  c(key, label, bbox, { type: "checkbox", shape });
const area = (key: string, label: string, bbox: Bbox): Field => c(key, label, bbox, { multiline: true });

const FEATURES =
  "Recuperación arcana. Una vez por día, al terminar un descanso corto, recuperás espacios de conjuro gastados cuyo nivel combinado sea igual o menor a la mitad de tu nivel de mago.\n\n" +
  "Portento. Al terminar un descanso largo tirá dos d20 y anotá los resultados. Podés reemplazar cualquier tirada de ataque, salvación o prueba de característica tuya o de una criatura que veas.\n\n" +
  "Adivinación experta. Cuando lanzás un conjuro de adivinación de nivel 2 o más con un espacio, recuperás un espacio gastado de nivel inferior.\n\n" +
  "Tercer ojo. Como acción adicional elegís visión en la oscuridad, visión etérea, comprensión mayor o ver lo invisible hasta tu próximo descanso.\n\n" +
  "Este texto sigue y sigue para que la caja desborde y aparezca la marca en la esquina inferior derecha.";

const INITIAL = {
  name: "Ilsa Brandavel",
  background: "Sabia",
  class: "Mago",
  species: "Elfa",
  subclass: "Adivinación",
  level: "5",
  xp: "6500",
  ac: "15",
  shield: false,
  hp_current: "27",
  hp_max: "32",
  death_success_1: true,
  death_success_2: true,
  death_failure_1: true,
  "str.mod": "+1",
  "str.score": "12",
  "str.save": "+1",
  "str.save_prof": false,
  "str.athletics_prof": true,
  "extra.expertise.str.athletics_prof": true,
  "str.athletics": "+7",
  "wis.mod": "+3",
  "wis.score": "16",
  "wis.save": "+6",
  "wis.save_prof": true,
  "wis.medicine": "+3",
  "wis.perception_prof": true,
  "extra.expertise.wis.perception_prof": true,
  "wis.perception": "+9",
  "wis.insight_prof": true,
  "wis.insight": "+6",
  heroic_inspiration: true,
  initiative: "+2",
  speed: "9 m",
  size: "M",
  passive_perception: "19",
  class_features_col1: FEATURES,
  class_features_col2: "Lanzamiento de conjuros. Inteligencia como aptitud mágica.",
  species_traits: "Visión en la oscuridad 18 m.\nAscendencia feérica.\nTrance.",
  feats: "Alerta\nIniciado en la magia (clérigo)",
  armor_light: true,
  weapons: "Armas sencillas",
  tools: "Útiles de caligrafía",
  circle_filled: true,
  diamond_filled: true,
  circle_expertise: true,
  "extra.expertise.circle_expertise": true,
  diamond_expertise: true,
  "extra.expertise.diamond_expertise": true,
};

/** Tarjeta de atributo con salvación y habilidades. */
function AbilityCard({
  x,
  y,
  name,
  abbr,
  skills,
}: {
  x: number;
  y: number;
  name: string;
  abbr: string;
  skills: [string, string][];
}) {
  const w = 96;
  const rows = 1 + skills.length;
  const h = 72 + rows * 14;
  const cx = x + 28;
  const cy = y + 44;
  return {
    svg: (
      <g key={abbr}>
        <Box x={x} y={y} w={w} h={h} />
        <Heading x={x} y={y} w={w} text={name} />
        <AbilityCircle cx={cx} cy={cy} r={16} box={[x + 54, y + 36, 22, 19]} />
        <Caption x={x + 65} y={y + 62} text="Puntuación" size={4.5} anchor="middle" />
        <path d={`M${x + 6},${y + 68} H${x + w - 6}`} style={{ stroke: "var(--sheet-line-soft)", strokeWidth: 0.6 }} />
        <Caption x={x + 35} y={y + 80.2} text="Tirada de salvación" size={4.4} weight={600} />
        {skills.map(([, label], i) => (
          <Caption key={label} x={x + 35} y={y + 94.2 + i * 14} text={label} uppercase={false} />
        ))}
      </g>
    ),
    controls: (
      <div key={abbr}>
        <TextField field={c(`${abbr}.mod`, `Modificador de ${name}`, [cx - 13, cy - 12, 26, 24])} number />
        <TextField
          field={c(`${abbr}.score`, `Puntuación de ${name}`, [x + 54, y + 36, 22, 19])}
          number
          size={9}
        />
        <Marker
          field={checkbox(`${abbr}.save_prof`, `Competencia en salvación de ${name}`, [x + 7, y + 74, 7, 7], "circle")}
        />
        <TextField
          field={c(`${abbr}.save`, `Salvación de ${name}`, [x + 16, y + 72, 17, 11])}
          number
          line
          size={7}
        />
        {skills.map(([key, label], i) => (
          <div key={key}>
            <Marker
              field={checkbox(`${key}_prof`, `Competencia en ${label}`, [x + 7, y + 88 + i * 14, 7, 7], "circle")}
              triState
            />
            <TextField
              field={c(key, label, [x + 16, y + 86 + i * 14, 17, 11])}
              number
              line
              size={7}
            />
          </div>
        ))}
      </div>
    ),
  };
}

const QUICK_STATS: [string, string][] = [
  ["initiative", "Iniciativa"],
  ["speed", "Velocidad"],
  ["size", "Tamaño"],
  ["passive_perception", "Percepción pasiva"],
];

const ARMOR_TRAINING: [string, string][] = [
  ["armor_light", "Armadura ligera"],
  ["armor_medium", "Armadura media"],
  ["armor_heavy", "Armadura pesada"],
  ["shields", "Armadura escudos"],
];

export default function PrimitivesPage() {
  const str = AbilityCard({ x: 16, y: 118, name: "Fuerza", abbr: "str", skills: [["str.athletics", "Atletismo"]] });
  const wis = AbilityCard({
    x: 118,
    y: 118,
    name: "Sabiduría",
    abbr: "wis",
    skills: [
      ["wis.medicine", "Medicina"],
      ["wis.perception", "Percepción"],
      ["wis.insight", "Perspicacia"],
    ],
  });

  return (
    <main className="sheet" style={{ background: "#e7e5e0", minHeight: "100vh", padding: "24px 16px" }}>
      <h1 style={{ font: "600 14px/1.4 var(--sheet-font), sans-serif", maxWidth: 860, margin: "0 auto 12px" }}>
        Primitivas de la hoja
      </h1>
      <SheetProvider initial={INITIAL}>
        <div style={{ maxWidth: 860, margin: "0 auto", boxShadow: "0 1px 4px rgb(0 0 0 / 0.18)" }}>
          <section className="sheet-page" aria-label="Muestrario de primitivas">
            <svg
              viewBox="0 0 603.12 774"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
              aria-hidden
            >
              <SheetDefs />

              {/* Identidad */}
              <Box x={16} y={10} w={234} h={84} double />
              <path d="M26,30 H244 M26,56 H136 M142,56 H244 M26,82 H136 M142,82 H244" style={{ stroke: "var(--sheet-line)", strokeWidth: 0.8 }} />
              <Caption x={26} y={37.5} text="Nombre del personaje" />
              <Caption x={26} y={63.5} text="Trasfondo" />
              <Caption x={142} y={63.5} text="Clase" />
              <Caption x={26} y={89.5} text="Especie" />
              <Caption x={142} y={89.5} text="Subclase" />

              {/* Nivel / PX */}
              <Medallion x={256} y={11} w={50} h={80} divider={0.62} />
              <Box x={267} y={26} w={28} h={17} bevel={2.5} strokeWidth={1} />
              <Caption x={281} y={51} text="Nivel" anchor="middle" />
              <Caption x={281} y={80} text="PX" anchor="middle" />

              {/* Clase de armadura */}
              <ArmorClassShield x={312} y={10} w={54} h={84} />
              <Caption x={339} y={22} text="Clase de" size={5.5} weight={700} anchor="middle" />
              <Caption x={339} y={28.5} text="armadura" size={5.5} weight={700} anchor="middle" />
              <Caption x={339} y={67} text="Escudo" size={4.8} anchor="middle" />

              {/* Puntos de golpe */}
              <Box x={372} y={10} w={112} h={84} />
              <Heading x={372} y={10} w={112} text="Puntos de golpe" size={7} />
              <path d="M436,34 V86" style={{ stroke: "var(--sheet-line-soft)", strokeWidth: 0.6 }} />
              <Caption x={405} y={80} text="Actuales" anchor="middle" />
              <Caption x={460} y={56} text="Temp" anchor="middle" />
              <Caption x={460} y={82} text="Máx." anchor="middle" />

              {/* Muerte */}
              <Box x={490} y={10} w={98} h={84} />
              <Heading x={490} y={10} w={98} text={"T.S. contra\nmuerte"} size={6.5} />
              <Caption x={498} y={56} text="Éxitos" />
              <Caption x={498} y={78} text="Fallos" />

              <Band x={14} y={99} w={575} h={14} />

              {/* Atributos */}
              {str.svg}
              {wis.svg}

              {/* Inspiración heroica */}
              <Box x={16} y={262} w={96} h={52} />
              <Heading x={16} y={262} w={96} text={"Inspiración\nheroica"} size={6.5} />

              {/* Stats rápidas */}
              {QUICK_STATS.map(([key, label], i) => {
                const x = 222 + i * 93;
                return (
                  <g key={key}>
                    <Box x={x} y={118} w={88} h={42} />
                    <Heading x={x} y={118} w={88} text={label} size={i === 3 ? 5.8 : 6.5} finial={false} />
                    <Box x={x + 25} y={135} w={38} h={20} bevel={3} strokeWidth={1} />
                  </g>
                );
              })}

              {/* Rasgos de clase */}
              <Box x={222} y={166} w={367} h={150} double />
              <Heading x={222} y={166} w={367} text="Rasgos de clase" />
              <Grid x={228} y={186} w={355} h={124} pattern="lines" />
              <path d="M405.5,186 V310" style={{ stroke: "var(--sheet-line)", strokeWidth: 0.8 }} />

              {/* Entrenamiento */}
              <Box x={16} y={322} w={198} h={122} />
              <Heading x={16} y={322} w={198} text="Entrenamiento y competencias" size={6.5} />
              <Caption x={22} y={352} text="Armaduras" />
              {["Ligeras", "Medias", "Pesadas", "Escudos"].map((t, i) => (
                <Caption key={t} x={86 + i * 31} y={352} text={t} size={5} uppercase={false} />
              ))}
              <Caption x={22} y={366} text="Armas" />
              <Box x={22} y={369} w={186} h={42} bevel={3} strokeWidth={0.8} />
              <Grid x={24} y={371} w={182} h={38} pattern="dots" />
              <Caption x={22} y={424} text="Herramientas" />

              {/* Especie y dotes */}
              <Box x={222} y={322} w={180} h={122} />
              <Heading x={222} y={322} w={180} text="Atributos de especie" size={7} />
              <Grid x={228} y={342} w={168} h={96} pattern="dots" />
              <Box x={409} y={322} w={180} h={122} />
              <Heading x={409} y={322} w={180} text="Dotes" size={7} />

              {/* Muestrario de variantes */}
              <Band x={14} y={452} w={575} h={10} cartouche={0} />
              <Caption x={301.56} y={478} text="Variantes" size={7} weight={700} anchor="middle" />
              <Box x={20} y={490} w={80} h={56} bevel={0} />
              <Caption x={60} y={556} text="bisel 0" anchor="middle" uppercase={false} />
              <Box x={110} y={490} w={80} h={56} bevel={3} />
              <Caption x={150} y={556} text="bisel 3" anchor="middle" uppercase={false} />
              <Box x={200} y={490} w={80} h={56} bevel={9} double strokeWidth={1.5} />
              <Caption x={240} y={556} text="bisel 9, doble, 1,5 pt" anchor="middle" uppercase={false} />
              <Medallion x={298} y={488} w={44} h={60} />
              <Caption x={320} y={556} text="medallón" anchor="middle" uppercase={false} />
              <ArmorClassShield x={356} y={490} w={40} h={56} double={false} />
              <Caption x={376} y={556} text="escudo simple" anchor="middle" uppercase={false} />
              <AbilityCircle cx={430} cy={518} r={20} box={null} />
              <Caption x={430} y={556} text="círculo sin caja" anchor="middle" uppercase={false} />
              <Box x={470} y={490} w={52} h={56} bevel={3} strokeWidth={0.8} />
              <Grid x={472} y={492} w={48} h={52} pattern="lines" />
              <Box x={530} y={490} w={56} h={56} bevel={3} strokeWidth={0.8} />
              <Grid x={532} y={492} w={52} h={52} pattern="dots" />
              <Caption x={528} y={556} text="rejilla y puntos" anchor="middle" uppercase={false} />

              <Caption x={20} y={580} text="Marcadores: vacío, marcado, pericia; foco con Tab" size={5.5} />
            </svg>

            {/* Capa de controles */}
            <div style={{ position: "absolute", inset: 0 }}>
              <TextField field={c("name", "Nombre del personaje", [26, 18, 218, 12])} size={9} />
              <TextField field={c("background", "Trasfondo", [26, 44, 110, 12])} />
              <TextField field={c("class", "Clase", [142, 44, 102, 12])} />
              <TextField field={c("species", "Especie", [26, 70, 110, 12])} />
              <TextField field={c("subclass", "Subclase", [142, 70, 102, 12])} />

              <TextField field={c("level", "Nivel", [267, 26, 28, 17])} number />
              <TextField field={c("xp", "Puntos de experiencia", [264, 62, 34, 12])} number size={7} line />

              <TextField field={c("ac", "Clase de armadura", [322, 33, 34, 24])} number size={15} />
              <Marker field={checkbox("shield", "Escudo", [335.5, 72, 7, 7], "diamond")} />

              <TextField field={c("hp_current", "Puntos de golpe actuales", [380, 36, 50, 34])} number size={18} />
              <TextField field={c("hp_temp", "Puntos de golpe temporales", [442, 36, 36, 13])} number line size={8} />
              <TextField field={c("hp_max", "Puntos de golpe máximos", [442, 62, 36, 13])} number line size={8} />

              {[1, 2, 3].map((n) => (
                <Marker key={`s${n}`} field={checkbox(`death_success_${n}`, `Éxito ${n}`, [538 + (n - 1) * 13, 44, 8, 8], "diamond")} />
              ))}
              {[1, 2, 3].map((n) => (
                <Marker key={`f${n}`} field={checkbox(`death_failure_${n}`, `Fallo ${n}`, [538 + (n - 1) * 13, 66, 8, 8], "diamond")} />
              ))}

              {str.controls}
              {wis.controls}

              <Marker field={checkbox("heroic_inspiration", "Inspiración heroica", [58, 292, 12, 12], "diamond")} />

              {QUICK_STATS.map(([key, label], i) => (
                <TextField
                  key={key}
                  field={c(key, label, [222 + i * 93 + 25, 135, 38, 20])}
                  number
                  size={10}
                />
              ))}

              <TextArea field={area("class_features_col1", "Rasgos de clase, columna 1", [228, 186, 175, 124])} />
              <TextArea field={area("class_features_col2", "Rasgos de clase, columna 2", [408, 186, 175, 124])} />

              {ARMOR_TRAINING.map(([key, label], i) => (
                <Marker key={key} field={checkbox(key, label, [77 + i * 31, 346, 7, 7], "diamond")} />
              ))}
              <TextArea field={area("weapons", "Armas", [24, 371, 182, 38])} />
              <TextField field={c("tools", "Herramientas", [22, 428, 186, 12])} line />

              <TextArea field={area("species_traits", "Atributos de especie", [228, 342, 168, 96])} />
              <TextArea field={area("feats", "Dotes", [415, 342, 168, 96])} line />

              <Marker field={checkbox("circle_empty", "Círculo vacío", [20, 588, 8, 8], "circle")} />
              <Marker field={checkbox("circle_filled", "Círculo marcado", [34, 588, 8, 8], "circle")} />
              <Marker field={checkbox("circle_expertise", "Círculo con pericia", [48, 588, 8, 8], "circle")} triState />
              <Marker field={checkbox("diamond_empty", "Rombo vacío", [70, 588, 8, 8], "diamond")} />
              <Marker field={checkbox("diamond_filled", "Rombo marcado", [84, 588, 8, 8], "diamond")} />
              <Marker field={checkbox("diamond_expertise", "Rombo con pericia", [98, 588, 8, 8], "diamond")} triState />
            </div>
          </section>
        </div>
      </SheetProvider>
    </main>
  );
}
