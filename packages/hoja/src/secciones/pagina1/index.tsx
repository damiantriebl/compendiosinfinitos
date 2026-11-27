"use client";

import type { ReactNode } from "react";
import type { Campo } from "../../tipos";
import { DefsHoja } from "../../primitivas";
import { DecoracionAtributos, renderAtributos } from "./atributos";
import { DecoracionCabecera, renderCabecera } from "./cabecera";
import { DecoracionColumnaDerecha, renderColumnaDerecha } from "./columna-derecha";
import { DecoracionEntrenamiento, renderEntrenamiento } from "./entrenamiento";

/** Decoración SVG completa de la página 1. */
export function DecoracionPagina1() {
  return (
    <>
      <DefsHoja />
      <DecoracionCabecera />
      <DecoracionAtributos />
      <DecoracionColumnaDerecha />
      <DecoracionEntrenamiento />
    </>
  );
}

/** Control de cada campo de la página 1; `undefined` deja el control genérico. */
export function renderPagina1(campo: Campo): ReactNode | undefined {
  return (
    renderCabecera(campo) ?? renderAtributos(campo) ?? renderColumnaDerecha(campo) ?? renderEntrenamiento(campo)
  );
}
