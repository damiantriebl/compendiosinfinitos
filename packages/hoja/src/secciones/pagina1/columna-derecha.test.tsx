import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CAMPOS } from "../../generado/campos.gen";
import { ConHoja } from "../../primitivas/prueba-utiles";
import { DecoracionColumnaDerecha, renderColumnaDerecha, SECCIONES_COLUMNA_DERECHA } from "./columna-derecha";
import { DecoracionEntrenamiento, renderEntrenamiento, SECCIONES_ENTRENAMIENTO } from "./entrenamiento";
import { renderPagina1 } from "./index";

afterEach(cleanup);

const de = (secciones: readonly string[]) => CAMPOS.filter((c) => secciones.includes(c.seccion));

test("ningún campo de la página 1 queda con el control genérico", () => {
  for (const campo of CAMPOS.filter((c) => c.pagina === 1)) {
    expect(renderPagina1(campo), campo.key).not.toBeUndefined();
  }
});

test("cada render cubre solo sus secciones", () => {
  const derecha = de(SECCIONES_COLUMNA_DERECHA);
  const pie = de(SECCIONES_ENTRENAMIENTO);
  expect(derecha.length).toBe(4 + 6 * 4 + 2 + 1 + 1);
  expect(pie.length).toBe(6);
  for (const c of CAMPOS) {
    expect(renderColumnaDerecha(c) !== undefined, c.key).toBe(derecha.includes(c));
    expect(renderEntrenamiento(c) !== undefined, c.key).toBe(pie.includes(c));
  }
});

test("los controles llevan name, data-pdf-id y el tipo adecuado", () => {
  const propios = [...de(SECCIONES_COLUMNA_DERECHA), ...de(SECCIONES_ENTRENAMIENTO)];
  const { container } = render(
    <ConHoja>{propios.map((c) => <div key={c.key}>{renderPagina1(c)}</div>)}</ConHoja>,
  );
  for (const campo of propios) {
    const el = container.querySelector(`[name="${campo.key}"]`);
    expect(el?.getAttribute("data-pdf-id"), campo.key).toBe(campo.pdfId);
  }
  expect(container.querySelector('[name="iniciativa"]')?.className).toContain("hoja-campo--numero");
  expect(container.querySelector('[name="armas_y_trucos.2.dano_tipo"]')?.className).toContain("hoja-campo--linea");
  expect(container.querySelector('[name="dotes"]')?.tagName).toBe("TEXTAREA");
  expect(container.querySelector('[name="armas"]')?.tagName).toBe("TEXTAREA");
  expect(container.querySelector('[name="escudos"]')?.closest(".hoja-marcador")?.getAttribute("data-forma")).toBe("rombo");
});

test("la decoración trae títulos de sección y rótulos de columna", () => {
  const { container } = render(
    <svg>
      <DecoracionColumnaDerecha />
      <DecoracionEntrenamiento />
    </svg>,
  );
  const textos = [...container.querySelectorAll("text")].map((t) => t.textContent);
  const todo = textos.join(" | ");
  for (const t of [
    "INICIATIVA",
    "VELOCIDAD",
    "TAMAÑO",
    "PERCEPCIÓN PASIVA",
    "ARMAS Y TRUCOS DE DAÑO",
    "RASGOS DE CLASE",
    "ATRIBUTOS DE ESPECIE",
    "DOTES",
    "ENTRENAMIENTO Y COMPETENCIAS CON EQUIPO",
    "ARMADURAS",
    "HERRAMIENTAS",
  ]) {
    expect(todo, t).toContain(t);
  }
  for (const t of ["Nombre", "Bonif. atq./CD", "Daño y tipo", "Notas", "Ligeras", "Medias", "Pesadas", "Escudos"]) {
    expect(textos, t).toContain(t);
  }
  expect(container.querySelectorAll(".hoja-stat")).toHaveLength(4);
});
