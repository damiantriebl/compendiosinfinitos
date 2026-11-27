"use client";

import type { CSSProperties } from "react";
import { useCampo } from "../estado";
import type { Campo } from "../tipos";
import { alinearCss, comoTexto, estiloPosicion, tamanoLetra, unirClases, type Alinear } from "./controles-comun";

export interface CampoTextoProps {
  campo: Campo;
  /** Nombre accesible. Por defecto `campo.label`. */
  ariaLabel?: string;
  /** Borde inferior (línea de escritura). */
  linea?: boolean;
  /** Variante numérica: centrada, cifras tabulares, más grande. */
  numero?: boolean;
  /** Alineación del texto. Por defecto izquierda (centro con `numero`). */
  alinear?: Alinear;
  /** Cuerpo de letra en pt. Por defecto 8; con `numero`, proporcional al alto del bbox (máx. 18). */
  tamano?: number;
  placeholder?: string;
  soloLectura?: boolean;
  /** Si es false no aplica `posicion(campo.bbox)` (lo ubica el contenedor). Por defecto true. */
  posicionar?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** `<input>` transparente posicionado sobre el bbox del campo. */
export function CampoTexto({
  campo,
  ariaLabel,
  linea = false,
  numero = false,
  alinear,
  tamano,
  placeholder,
  soloLectura = false,
  posicionar = true,
  className,
  style,
}: CampoTextoProps) {
  const [valor, setValor] = useCampo(campo.key);
  const alto = campo.bbox[3];
  const cuerpo = tamano ?? (numero ? Math.min(18, Math.max(8, alto * 0.62)) : 8);
  return (
    <input
      type="text"
      name={campo.key}
      data-pdf-id={campo.pdfId}
      aria-label={ariaLabel ?? campo.label}
      value={comoTexto(valor)}
      onChange={(e) => setValor(e.target.value)}
      placeholder={placeholder}
      readOnly={soloLectura}
      autoComplete="off"
      spellCheck={!numero}
      className={unirClases(
        "hoja-control",
        "hoja-campo",
        linea && "hoja-campo--linea",
        numero && "hoja-campo--numero",
        className,
      )}
      style={{
        ...estiloPosicion(campo, posicionar),
        fontSize: tamanoLetra(cuerpo),
        textAlign: alinearCss[alinear ?? (numero ? "centro" : "izquierda")],
        ...style,
      }}
    />
  );
}
