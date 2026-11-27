"use client";

import { useId, type CSSProperties, type KeyboardEvent } from "react";
import { useCampo } from "../estado";
import type { Campo, Forma } from "../tipos";
import { estiloPosicion, unirClases } from "./controles-comun";

/** Clave donde se guarda el segundo nivel (pericia) de un marcador triestado. Es dato de la app, no del PDF. */
export const clavePericia = (key: string): string => `extra.pericia.${key}`;

const ESTADOS_TRIESTADO = ["sin competencia", "competencia", "pericia"] as const;

export interface MarcadorProps {
  campo: Campo;
  /** Nombre accesible. Por defecto `campo.label`. */
  ariaLabel?: string;
  /** Forma del dibujo. Por defecto `campo.forma`, o círculo. */
  forma?: Forma;
  /**
   * Cicla 0 → 1 → 2 → 0 (sin competencia, competencia, pericia). La casilla del PDF (`campo.key`) queda en true
   * para 1 y 2; el 2 se guarda además en `extra.pericia.<key>` y se dibuja con un anillo extra.
   */
  triestado?: boolean;
  /** Si es false no aplica `posicion(campo.bbox)`. Por defecto true. */
  posicionar?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Casilla real (`<input type="checkbox">`) dibujada como círculo o rombo del tamaño del bbox.
 * El input invisible se agranda a 16 px como mínimo para el clic sin mover el dibujo.
 */
export function Marcador({
  campo,
  ariaLabel,
  forma,
  triestado = false,
  posicionar = true,
  className,
  style,
}: MarcadorProps) {
  const [valor, setValor] = useCampo(campo.key);
  const [extra, setExtra] = useCampo(clavePericia(campo.key));
  const idEstado = useId();
  const marcado = valor === true;
  const estado: 0 | 1 | 2 = !marcado ? 0 : triestado && extra === true ? 2 : 1;

  const alternar = () => {
    if (!triestado) {
      setValor(!marcado);
      return;
    }
    const siguiente = ((estado + 1) % 3) as 0 | 1 | 2;
    setValor(siguiente > 0);
    setExtra(siguiente === 2);
  };

  // Espacio se maneja acá (y se cancela el default) para que funcione igual en todos los entornos
  // y el navegador no dispare un segundo cambio al soltar la tecla.
  const alTeclaAbajo = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      if (!e.repeat) alternar();
    }
  };
  const alTeclaArriba = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === " " || e.key === "Spacebar") e.preventDefault();
  };

  // Es un <label>: un clic en el área ampliada (::before) también alterna la casilla.
  return (
    <label
      className={unirClases("hoja-marcador", className)}
      data-forma={forma ?? campo.forma ?? "circulo"}
      data-estado={estado}
      style={{ ...estiloPosicion(campo, posicionar), ...style }}
    >
      <input
        type="checkbox"
        name={campo.key}
        data-pdf-id={campo.pdfId}
        aria-label={ariaLabel ?? campo.label}
        aria-describedby={triestado ? idEstado : undefined}
        checked={marcado}
        onChange={alternar}
        onKeyDown={alTeclaAbajo}
        onKeyUp={alTeclaArriba}
        className="hoja-control hoja-marcador__input"
      />
      <span className="hoja-marcador__dibujo" aria-hidden />
      {triestado && (
        <span id={idEstado} className="hoja-visualmente-oculto">
          {ESTADOS_TRIESTADO[estado]}
        </span>
      )}
    </label>
  );
}
