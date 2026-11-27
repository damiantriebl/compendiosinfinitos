"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useCampo } from "../estado";
import type { Campo } from "../tipos";
import { alinearCss, comoTexto, estiloPosicion, tamanoLetra, unirClases, type Alinear } from "./controles-comun";

export const TEXTO_DESBORDE = "El texto no entra en la caja";

export interface AreaTextoProps {
  campo: Campo;
  /** Nombre accesible. Por defecto `campo.label`. */
  ariaLabel?: string;
  /** Renglones con borde inferior en cada línea (en lugar de fondo liso). */
  linea?: boolean;
  alinear?: Alinear;
  /** Cuerpo de letra en pt. Por defecto 7. */
  tamano?: number;
  placeholder?: string;
  soloLectura?: boolean;
  /** Si es false no aplica `posicion(campo.bbox)`. Por defecto true. */
  posicionar?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * `<textarea>` transparente sobre el bbox, sin redimensionar. Si el contenido no entra
 * (scrollHeight > clientHeight) muestra una marca discreta en la esquina inferior derecha.
 */
export function AreaTexto({
  campo,
  ariaLabel,
  linea = false,
  alinear = "izquierda",
  tamano = 7,
  placeholder,
  soloLectura = false,
  posicionar = true,
  className,
  style,
}: AreaTextoProps) {
  const [valor, setValor] = useCampo(campo.key);
  const ref = useRef<HTMLTextAreaElement>(null);
  const [desborda, setDesborda] = useState(false);
  const idAviso = useId();
  const texto = comoTexto(valor);

  // Se mide al cambiar el texto y cuando cambia el tamaño de la caja (la página escala con el ancho).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setDesborda(el.scrollHeight > el.clientHeight + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [texto]);

  return (
    <div
      className={unirClases("hoja-area", desborda && "hoja-area--desborda", className)}
      style={{ ...estiloPosicion(campo, posicionar), ...style }}
    >
      <textarea
        ref={ref}
        name={campo.key}
        data-pdf-id={campo.pdfId}
        aria-label={ariaLabel ?? campo.label}
        aria-describedby={desborda ? idAviso : undefined}
        value={texto}
        onChange={(e) => setValor(e.target.value)}
        placeholder={placeholder}
        readOnly={soloLectura}
        className={unirClases("hoja-control", "hoja-area__texto", linea && "hoja-area__texto--renglones")}
        style={{ fontSize: tamanoLetra(tamano), textAlign: alinearCss[alinear] }}
      />
      {desborda && (
        <span id={idAviso} className="hoja-area__desborde" title={TEXTO_DESBORDE}>
          <span className="hoja-visualmente-oculto">{TEXTO_DESBORDE}</span>
        </span>
      )}
    </div>
  );
}
