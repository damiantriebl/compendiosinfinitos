"use client";

import type { ReactNode } from "react";
import type { Campo } from "../../tipos";
import { DefsHoja } from "../../primitivas";
import { DecoracionColumnaDerecha2, renderColumnaDerecha2 } from "./columna-derecha";
import { DecoracionConjuros, renderConjuros } from "./conjuros";

/** Decoración SVG completa de la página 2. */
export function DecoracionPagina2() {
  return (
    <>
      <DefsHoja />
      <DecoracionConjuros />
      <DecoracionColumnaDerecha2 />
    </>
  );
}

/** Control de cada campo de la página 2; `undefined` deja el control genérico. */
export function renderPagina2(campo: Campo): ReactNode | undefined {
  return renderConjuros(campo) ?? renderColumnaDerecha2(campo);
}
