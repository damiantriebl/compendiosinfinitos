"use client";

import { Fragment, type CSSProperties, type ReactNode } from "react";
import { useCampo } from "../estado";
import { CAMPOS, NOMBRE_ACCESIBLE, type ClaveCampo } from "../generado/campos.gen";
import { posicion, pt } from "../medidas";
import type { Campo } from "../tipos";

/** Render alternativo por campo: devolver `undefined` deja el control genérico. */
export type RenderCampo = (campo: Campo) => ReactNode | undefined;

/** Nombre accesible único del campo (en tablas: "Armas, fila 3, Daño y tipo"). */
export const nombreAccesible = (campo: Campo): string =>
  NOMBRE_ACCESIBLE[campo.key as ClaveCampo] ?? campo.label;

/**
 * Coloca todos los campos de una página en su bbox. Por defecto usa controles genéricos
 * (input / textarea / checkbox); `render` permite que una sección dibuje los suyos.
 */
export function CapaControles({ pagina, render }: { pagina: 1 | 2; render?: RenderCampo }) {
  return (
    <>
      <style href="hoja-controles-genericos" precedence="default">
        {CSS_GENERICO}
      </style>
      {CAMPOS.filter((c) => c.pagina === pagina).map((campo) => {
        const propio = render?.(campo);
        return propio !== undefined ? (
          <Fragment key={campo.key}>{propio}</Fragment>
        ) : (
          <ControlGenerico key={campo.key} campo={campo} />
        );
      })}
    </>
  );
}

/** Tamaño de letra en pt según el alto del campo (texto de una línea). */
const letraPt = (alto: number) => Math.min(Math.max(alto * 0.7, 6), 14);

/** Control genérico de un campo, posicionado en su bbox y conectado al estado. */
export function ControlGenerico({ campo }: { campo: Campo }) {
  const [valor, setValor] = useCampo(campo.key);
  const comunes = {
    name: campo.key,
    "data-pdf-id": campo.pdfId,
    "aria-label": nombreAccesible(campo),
  };

  if (campo.tipo === "casilla") {
    return (
      <input
        {...comunes}
        type="checkbox"
        className="hoja-control hoja-casilla"
        data-forma={campo.forma}
        style={posicion(campo.bbox)}
        checked={valor === true}
        onChange={(e) => setValor(e.target.checked)}
      />
    );
  }

  const texto = typeof valor === "string" ? valor : "";
  if (campo.multilinea) {
    return (
      <textarea
        {...comunes}
        className="hoja-control hoja-texto hoja-texto--area"
        style={{ ...posicion(campo.bbox), fontSize: pt(7), lineHeight: pt(10) }}
        value={texto}
        onChange={(e) => setValor(e.target.value)}
      />
    );
  }
  const estilo: CSSProperties = { ...posicion(campo.bbox), fontSize: pt(letraPt(campo.bbox[3])) };
  return (
    <input
      {...comunes}
      type="text"
      className="hoja-control hoja-texto"
      style={estilo}
      value={texto}
      onChange={(e) => setValor(e.target.value)}
    />
  );
}

/*
 * Estilo mínimo de los controles genéricos: legible, sin pretender el diseño final.
 * La base va en `:where()` (especificidad 0) porque este <style> se inyecta después de primitivas.css:
 * con `.hoja-control` a secas pisaba `.hoja-campo--linea`, `.hoja-campo` (line-height) y demás en los controles propios.
 */
const CSS_GENERICO = `
:where(.hoja-control) {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 0;
  outline: none;
}
.hoja-texto {
  padding: 0 calc(1.5 * var(--hoja-pt));
  border-bottom: 1px solid var(--hoja-linea, #8c8c8c);
  font-size: calc(8 * var(--hoja-pt));
}
.hoja-texto--area {
  resize: none;
  overflow: auto;
  padding: calc(2 * var(--hoja-pt));
  border: 1px solid var(--hoja-linea-suave, #c9c9c9);
}
.hoja-texto:focus-visible { background: color-mix(in srgb, var(--hoja-foco, #fff1b8) 30%, transparent); }
.hoja-casilla {
  appearance: none;
  cursor: pointer;
  border: 1px solid var(--hoja-tinta, #1a1a1a);
  background: transparent;
}
.hoja-casilla[data-forma="circulo"] { border-radius: 50%; }
.hoja-casilla[data-forma="rombo"] {
  border: 0;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  background: var(--hoja-linea-suave, #c9c9c9);
}
.hoja-casilla:checked { background: var(--hoja-tinta, #1a1a1a); }
.hoja-casilla:focus-visible { outline: 2px solid var(--hoja-foco, #fff1b8); outline-offset: 1px; }
`;
