/**
 * Página de desarrollo de T5 (atributos): la hoja con solo la decoración y los controles de las columnas
 * izquierda y media de la página 1, para compararla con ov-1.png sin depender del resto de las secciones.
 */
import { HojaPersonaje } from "../../../../../../packages/hoja/src/pagina/HojaPersonaje";
import { DefsHoja } from "../../../../../../packages/hoja/src/primitivas/reticula";
import {
  DecoracionAtributos,
  renderAtributos,
} from "../../../../../../packages/hoja/src/secciones/pagina1/atributos";

export const metadata = { title: "Hoja: atributos (desarrollo)" };

const INICIAL = {
  bonif_competencia: "+3",
  "fue.mod": "+1",
  "fue.puntuacion": "12",
  "fue.salvacion": "+1",
  "fue.atletismo": "+7",
  "fue.atletismo_comp": true,
  "extra.pericia.fue.atletismo_comp": true,
  "des.mod": "+2",
  "des.puntuacion": "14",
  "des.salvacion": "+2",
  "des.acrobacias": "+2",
  "des.juego_de_manos": "+2",
  "des.sigilo": "+5",
  "des.sigilo_comp": true,
  "con.mod": "+1",
  "con.puntuacion": "13",
  "con.salvacion": "+1",
  "int.mod": "+4",
  "int.puntuacion": "18",
  "int.salvacion": "+7",
  "int.salvacion_comp": true,
  "int.conocimiento_arcano": "+7",
  "int.conocimiento_arcano_comp": true,
  "int.historia": "+7",
  "int.historia_comp": true,
  "int.investigacion": "+4",
  "int.naturaleza": "+4",
  "int.religion": "+4",
  "sab.mod": "+3",
  "sab.puntuacion": "16",
  "sab.salvacion": "+6",
  "sab.salvacion_comp": true,
  "sab.medicina": "+3",
  "sab.percepcion": "+9",
  "sab.percepcion_comp": true,
  "extra.pericia.sab.percepcion_comp": true,
  "sab.perspicacia": "+6",
  "sab.perspicacia_comp": true,
  "sab.supervivencia": "+3",
  "sab.trato_con_animales": "+3",
  "car.mod": "-1",
  "car.puntuacion": "8",
  "car.salvacion": "-1",
  "car.engano": "-1",
  "car.interpretacion": "-1",
  "car.intimidacion": "-1",
  "car.persuasion": "-1",
  inspiracion_heroica: true,
};

export default function AtributosDevPage() {
  return (
    <main style={{ maxWidth: 838, margin: "0 auto" }}>
      <HojaPersonaje
        inicial={INICIAL}
        decoracion={{
          1: (
            <>
              <DefsHoja />
              <DecoracionAtributos />
            </>
          ),
        }}
        render={renderAtributos}
      />
    </main>
  );
}
