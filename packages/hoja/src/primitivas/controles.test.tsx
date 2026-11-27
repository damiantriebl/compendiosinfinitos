import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { AreaTexto, TEXTO_DESBORDE } from "./area-texto";
import { CampoTexto } from "./campo-texto";
import { clavePericia, Marcador } from "./marcador";
import { campoDePrueba, ConHoja } from "./prueba-utiles";

afterEach(cleanup);

const leerEstado = () => JSON.parse(screen.getByTestId("estado").textContent ?? "{}") as Record<string, unknown>;

test("CampoTexto lleva name, data-pdf-id, aria-label y escribe en el estado", () => {
  const campo = campoDePrueba({ key: "nombre", pdfId: "text_1weyj", label: "Nombre del personaje" });
  render(
    <ConHoja>
      <CampoTexto campo={campo} linea />
    </ConHoja>,
  );
  const input = screen.getByRole("textbox", { name: "Nombre del personaje" });
  expect(input.getAttribute("name")).toBe("nombre");
  expect(input.getAttribute("data-pdf-id")).toBe("text_1weyj");
  expect(input.className).toContain("hoja-campo--linea");
  expect(input.style.left).toBe("calc(10 * var(--hoja-pt))");
  fireEvent.change(input, { target: { value: "Ilsa" } });
  expect(leerEstado().nombre).toBe("Ilsa");
});

test("CampoTexto acepta aria-label propio y variante número centrada", () => {
  render(<CampoTexto campo={campoDePrueba({ key: "fue.mod" })} ariaLabel="Modificador de Fuerza" numero />);
  const input = screen.getByRole("textbox", { name: "Modificador de Fuerza" });
  expect(input.className).toContain("hoja-campo--numero");
  expect(input.style.textAlign).toBe("center");
});

test("AreaTexto: atributos y marca de desborde cuando scrollHeight > clientHeight", () => {
  const campo = campoDePrueba({ key: "dotes", pdfId: "textarea_108cwup", label: "Dotes", multilinea: true });
  const proto = HTMLTextAreaElement.prototype;
  let alto = 50;
  const sh = Object.getOwnPropertyDescriptor(proto, "scrollHeight");
  const ch = Object.getOwnPropertyDescriptor(proto, "clientHeight");
  Object.defineProperty(proto, "scrollHeight", { configurable: true, get: () => alto });
  Object.defineProperty(proto, "clientHeight", { configurable: true, get: () => 100 });
  try {
    render(
      <ConHoja>
        <AreaTexto campo={campo} />
      </ConHoja>,
    );
    const area = screen.getByRole("textbox", { name: "Dotes" });
    expect(area.tagName).toBe("TEXTAREA");
    expect(area.getAttribute("name")).toBe("dotes");
    expect(area.getAttribute("data-pdf-id")).toBe("textarea_108cwup");
    expect(screen.queryByTitle(TEXTO_DESBORDE)).toBeNull();

    alto = 180;
    act(() => {
      fireEvent.change(area, { target: { value: "muchas\nlíneas\nde\ntexto" } });
    });
    const marca = screen.getByTitle(TEXTO_DESBORDE);
    expect(marca.textContent).toBe(TEXTO_DESBORDE);
    expect(area.getAttribute("aria-describedby")).toBe(marca.id);

    alto = 60;
    act(() => {
      fireEvent.change(area, { target: { value: "corto" } });
    });
    expect(screen.queryByTitle(TEXTO_DESBORDE)).toBeNull();
  } finally {
    if (sh) Object.defineProperty(proto, "scrollHeight", sh);
    else delete (proto as unknown as Record<string, unknown>).scrollHeight;
    if (ch) Object.defineProperty(proto, "clientHeight", ch);
    else delete (proto as unknown as Record<string, unknown>).clientHeight;
  }
});

const casilla = campoDePrueba({
  key: "inspiracion_heroica",
  label: "Inspiración heroica",
  pdfId: "checkbox_148ljtb",
  tipo: "casilla",
  forma: "rombo",
  bbox: [53, 587, 10, 10],
});

test("Marcador: checkbox real con atributos y forma", () => {
  const { container } = render(
    <ConHoja>
      <Marcador campo={casilla} />
    </ConHoja>,
  );
  const cb = screen.getByRole("checkbox", { name: "Inspiración heroica" });
  expect(cb.getAttribute("name")).toBe("inspiracion_heroica");
  expect(cb.getAttribute("data-pdf-id")).toBe("checkbox_148ljtb");
  expect(container.querySelector(".hoja-marcador")?.getAttribute("data-forma")).toBe("rombo");
});

test("Marcador cambia con click y con Espacio", () => {
  render(
    <ConHoja>
      <Marcador campo={casilla} ariaLabel="Inspiración" />
    </ConHoja>,
  );
  const cb = screen.getByRole("checkbox", { name: "Inspiración" }) as HTMLInputElement;
  expect(cb.checked).toBe(false);
  fireEvent.click(cb);
  expect(cb.checked).toBe(true);
  expect(leerEstado().inspiracion_heroica).toBe(true);

  cb.focus();
  fireEvent.keyDown(cb, { key: " ", code: "Space" });
  fireEvent.keyUp(cb, { key: " ", code: "Space" });
  expect(cb.checked).toBe(false);
  expect(leerEstado().inspiracion_heroica).toBe(false);

  fireEvent.keyDown(cb, { key: " ", code: "Space" });
  expect(cb.checked).toBe(true);
});

test("Marcador triestado cicla 0 → 1 → 2 → 0 y escribe las dos claves", () => {
  const habilidad = campoDePrueba({
    key: "sigilo.comp",
    label: "Competencia en Sigilo",
    pdfId: "checkbox_sigilo",
    tipo: "casilla",
    forma: "circulo",
    bbox: [27, 402, 6, 6],
  });
  const { container } = render(
    <ConHoja>
      <Marcador campo={habilidad} triestado />
    </ConHoja>,
  );
  const cb = screen.getByRole("checkbox", { name: "Competencia en Sigilo" }) as HTMLInputElement;
  const envoltura = container.querySelector(".hoja-marcador")!;
  const extra = clavePericia("sigilo.comp");
  expect(extra).toBe("extra.pericia.sigilo.comp");

  expect(envoltura.getAttribute("data-estado")).toBe("0");
  expect(screen.getByText("sin competencia")).toBeTruthy();

  fireEvent.click(cb);
  expect(envoltura.getAttribute("data-estado")).toBe("1");
  expect(cb.checked).toBe(true);
  expect(leerEstado()).toMatchObject({ "sigilo.comp": true, [extra]: false });

  fireEvent.keyDown(cb, { key: " " });
  expect(envoltura.getAttribute("data-estado")).toBe("2");
  expect(cb.checked).toBe(true);
  expect(leerEstado()).toMatchObject({ "sigilo.comp": true, [extra]: true });
  expect(screen.getByText("pericia")).toBeTruthy();

  fireEvent.click(cb);
  expect(envoltura.getAttribute("data-estado")).toBe("0");
  expect(cb.checked).toBe(false);
  expect(leerEstado()).toMatchObject({ "sigilo.comp": false, [extra]: false });
});
