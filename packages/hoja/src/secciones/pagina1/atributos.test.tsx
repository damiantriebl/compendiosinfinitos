import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CAMPOS, CAMPOS_POR_CLAVE } from "../../generado/campos.gen";
import { ConHoja } from "../../primitivas/prueba-utiles";
import { DecoracionAtributos, renderAtributos, SECCIONES_ATRIBUTOS } from "./atributos";

afterEach(cleanup);

const propios = CAMPOS.filter((c) => (SECCIONES_ATRIBUTOS as readonly string[]).includes(c.seccion));

test("renderAtributos cubre todos los campos de las 8 secciones", () => {
  expect(new Set(propios.map((c) => c.seccion)).size).toBe(8);
  expect(propios.length).toBe(1 + 6 * 4 + 18 * 2 + 1);
  for (const campo of propios) expect(renderAtributos(campo), campo.key).not.toBeUndefined();
});

test("renderAtributos devuelve undefined para campos de otras secciones", () => {
  expect(renderAtributos(CAMPOS_POR_CLAVE.nombre)).toBeUndefined();
  expect(renderAtributos(CAMPOS_POR_CLAVE.iniciativa)).toBeUndefined();
  expect(CAMPOS.filter((c) => !propios.includes(c)).every((c) => renderAtributos(c) === undefined)).toBe(true);
});

test("los controles llevan name, data-pdf-id y la forma correcta", () => {
  const { container } = render(<ConHoja>{propios.map((c) => <div key={c.key}>{renderAtributos(c)}</div>)}</ConHoja>);
  for (const campo of propios) {
    const el = container.querySelector(`[name="${campo.key}"]`);
    expect(el?.getAttribute("data-pdf-id"), campo.key).toBe(campo.pdfId);
  }
  const forma = (k: string) => container.querySelector(`[name="${k}"]`)?.closest(".hoja-marcador")?.getAttribute("data-forma");
  expect(forma("inspiracion_heroica")).toBe("rombo");
  expect(forma("fue.salvacion_comp")).toBe("circulo");
  expect(forma("sab.percepcion_comp")).toBe("circulo");
  // Habilidades triestado (pericia); salvaciones no.
  expect(screen.getByRole("checkbox", { name: "Competencia en Percepción" }).getAttribute("aria-describedby")).toBeTruthy();
  expect(
    screen.getByRole("checkbox", { name: "Fuerza: Competencia en salvación" }).getAttribute("aria-describedby"),
  ).toBeNull();
  expect(container.querySelector('[name="fue.mod"]')?.className).toContain("hoja-campo--numero");
  expect(container.querySelector('[name="bonif_competencia"]')?.className).toContain("hoja-campo--numero");
  expect(container.querySelector('[name="fue.atletismo"]')?.className).not.toContain("hoja-campo--numero");
});

test("la decoración tiene las 8 tarjetas y los nombres de habilidad en español", () => {
  const { container } = render(
    <svg>
      <DecoracionAtributos />
    </svg>,
  );
  expect(container.querySelectorAll(".hoja-tarjeta-atributo")).toHaveLength(6);
  expect(container.querySelector(".hoja-bonificador")).not.toBeNull();
  expect(container.querySelector(".hoja-inspiracion")).not.toBeNull();
  const textos = [...container.querySelectorAll("text")].map((t) => t.textContent);
  for (const n of ["Atletismo", "Juego de manos", "Conocimiento", "arcano", "Trato con animales", "Engaño", "Persuasión"]) {
    expect(textos, n).toContain(n);
  }
  expect(textos).toContain("FUERZA");
  expect(textos.filter((t) => t === "Tirada de salvación")).toHaveLength(6);
});
