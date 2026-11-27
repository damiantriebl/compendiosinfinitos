import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CAMPOS } from "../../generado/campos.gen";
import { ConHoja } from "../../primitivas/prueba-utiles";
import { DecoracionPagina2, renderPagina2 } from "./index";

afterEach(cleanup);

const pagina2 = CAMPOS.filter((c) => c.pagina === 2);

test("ningún campo de la página 2 queda con el control genérico", () => {
  for (const campo of pagina2) expect(renderPagina2(campo), campo.key).not.toBeUndefined();
  for (const campo of CAMPOS.filter((c) => c.pagina === 1)) expect(renderPagina2(campo), campo.key).toBeUndefined();
});

test("los controles llevan name, data-pdf-id y la forma correcta", () => {
  const { container } = render(<ConHoja>{pagina2.map((c) => <div key={c.key}>{renderPagina2(c)}</div>)}</ConHoja>);
  for (const campo of pagina2) {
    expect(container.querySelector(`[name="${campo.key}"]`)?.getAttribute("data-pdf-id"), campo.key).toBe(campo.pdfId);
  }
  const forma = (k: string) => container.querySelector(`[name="${k}"]`)?.closest(".hoja-marcador")?.getAttribute("data-forma");
  expect(forma("nivel_1.gastado_1")).toBe("rombo");
  expect(forma("trucos_y_conjuros.4.ritual")).toBe("rombo");
  expect(forma("sintonizacion_2_activa")).toBe("rombo");
  expect(container.querySelector('[name="equipo"]')?.tagName).toBe("TEXTAREA");
  expect(container.querySelector('[name="po"]')?.className).toContain("hoja-campo--numero");
});

test("la decoración trae títulos y rótulos", () => {
  const { container } = render(
    <svg>
      <DecoracionPagina2 />
    </svg>,
  );
  const todo = [...container.querySelectorAll("text")].map((t) => t.textContent).join(" | ");
  for (const t of [
    "APTITUD MÁGICA",
    "ESPACIOS DE CONJURO",
    "TRUCOS Y CONJUROS PREPARADOS",
    "DE LANZ.",
    "ALCANCE",
    "ASPECTO",
    "HISTORIA Y PERSONALIDAD",
    "ALINEAMIENTO",
    "IDIOMAS",
    "EQUIPO",
    "SINTONIZACIÓN",
    "MONEDAS",
    "PPT",
    "platino",
  ]) {
    expect(todo, t).toContain(t);
  }
});
