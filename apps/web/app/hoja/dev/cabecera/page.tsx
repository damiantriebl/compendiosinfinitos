"use client";

/**
 * Página de desarrollo de la cabecera de la página 1 (T5). Cliente porque `render` es una función
 * y no puede cruzar de un server component a `HojaPersonaje`.
 */
import { HojaPersonaje } from "@repo/hoja";
import { DefsHoja } from "../../../../../../packages/hoja/src/primitivas/reticula";
import {
  DecoracionCabecera,
  renderCabecera,
} from "../../../../../../packages/hoja/src/secciones/pagina1/cabecera";

const INICIAL = {
  nombre: "Ilsa Brandavel",
  trasfondo: "Sabia",
  clase: "Maga",
  especie: "Elfa",
  subclase: "Adivinación",
  nivel: "5",
  px: "6500",
  ca: "15",
  "extra.escudo": true,
  pg_actuales: "27",
  pg_temp: "4",
  pg_max: "32",
  dg_gastados: "2",
  dg_max: "5d6",
  exito_1: true,
  exito_2: true,
  fallo_1: true,
};

export default function CabeceraDevPage() {
  return (
    <main style={{ width: 838, margin: 0, padding: 0 }}>
      <HojaPersonaje
        inicial={INICIAL}
        decoracion={{
          1: (
            <>
              <DefsHoja />
              <DecoracionCabecera />
            </>
          ),
        }}
        render={renderCabecera}
      />
    </main>
  );
}
