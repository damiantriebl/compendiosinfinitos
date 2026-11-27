"use client";

import type { CSSProperties } from "react";
import { HojaPersonaje } from "../pagina/HojaPersonaje";
import type { Campo, HojaValores } from "../tipos";
import { DecoracionPagina1, renderPagina1 } from "./pagina1";
import { DecoracionPagina2, renderPagina2 } from "./pagina2";

const renderHoja = (campo: Campo) => (campo.pagina === 1 ? renderPagina1(campo) : renderPagina2(campo));

/** La hoja D&D 2024 con el diseño propio de todas las secciones. Se puede usar desde un server component. */
export function HojaDnd2024({ inicial, style }: { inicial?: HojaValores; style?: CSSProperties }) {
  return (
    <HojaPersonaje
      inicial={inicial}
      style={style}
      decoracion={{ 1: <DecoracionPagina1 />, 2: <DecoracionPagina2 /> }}
      render={renderHoja}
    />
  );
}
