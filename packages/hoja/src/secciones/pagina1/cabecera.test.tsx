import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CAMPOS, CAMPOS_POR_CLAVE } from "../../generado/campos.gen";
import { ConHoja } from "../../primitivas/prueba-utiles";
import { CLAVE_ESCUDO, DecoracionCabecera, renderCabecera, SECCIONES_CABECERA } from "./cabecera";

afterEach(cleanup);

const propios = CAMPOS.filter((c) => (SECCIONES_CABECERA as readonly string[]).includes(c.seccion));

test("renderCabecera cubre todos los campos de las 5 secciones de la cabecera", () => {
  expect(new Set(propios.map((c) => c.seccion))).toEqual(new Set(SECCIONES_CABECERA));
  expect(propios).toHaveLength(19);
  for (const campo of propios) expect(renderCabecera(campo), campo.key).not.toBeUndefined();
});

test("renderCabecera devuelve undefined para campos de otras secciones", () => {
  const ajenos = CAMPOS.filter((c) => !(SECCIONES_CABECERA as readonly string[]).includes(c.seccion));
  expect(ajenos.length).toBeGreaterThan(0);
  expect(renderCabecera(CAMPOS_POR_CLAVE["bonif_competencia"])).toBeUndefined();
  for (const campo of ajenos) expect(renderCabecera(campo), campo.key).toBeUndefined();
});

test("los controles llevan name y data-pdf-id; el escudo extra no lleva data-pdf-id", () => {
  const { container } = render(
    <ConHoja>
      {propios.map((c) => (
        <div key={c.key}>{renderCabecera(c)}</div>
      ))}
    </ConHoja>,
  );
  const conId = container.querySelectorAll("[data-pdf-id]");
  expect(conId).toHaveLength(propios.length);
  for (const campo of propios) {
    expect(container.querySelector(`[name="${campo.key}"]`)?.getAttribute("data-pdf-id")).toBe(campo.pdfId);
  }
  expect(container.querySelectorAll('[data-forma="rombo"] input[data-pdf-id]')).toHaveLength(6);

  const escudo = screen.getByRole("checkbox", { name: "Escudo" });
  expect(escudo.getAttribute("name")).toBe(CLAVE_ESCUDO);
  expect(escudo.hasAttribute("data-pdf-id")).toBe(false);
  fireEvent.click(escudo);
  expect(JSON.parse(screen.getByTestId("estado").textContent ?? "{}")[CLAVE_ESCUDO]).toBe(true);
});

test("la decoración rotula cada línea de la cabecera", () => {
  const { container } = render(
    <svg>
      <DecoracionCabecera />
    </svg>,
  );
  const textos = container.textContent ?? "";
  for (const t of ["NOMBRE DEL PERSONAJE", "TRASFONDO", "SUBCLASE", "NIVEL", "PX", "ESCUDO", "TEMP", "GASTADOS", "ÉXITOS", "FALLOS"]) {
    expect(textos).toContain(t);
  }
});
