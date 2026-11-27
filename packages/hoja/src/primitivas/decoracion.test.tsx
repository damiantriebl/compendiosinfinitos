import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Banda, Caja, CirculoAtributo, Encabezado, EscudoCA, Medallon } from "./decoracion";
import { DefsHoja, ID_PUNTOS, ID_REJILLA, Reticula } from "./reticula";
import { rutaBiselada } from "./svg-comun";

afterEach(cleanup);

test("rutaBiselada recorta las cuatro esquinas", () => {
  expect(rutaBiselada(0, 0, 100, 50, 5)).toBe("M5,0 H95 L100,5 V45 L95,50 H5 L0,45 V5 Z");
  // el chaflán nunca supera la mitad del lado menor
  expect(rutaBiselada(0, 0, 10, 4, 9)).toBe("M2,0 H8 L10,2 V2 L8,4 H2 L0,2 V2 Z");
});

test("las piezas SVG son decorativas y el encabezado usa <text>", () => {
  const { container } = render(
    <svg viewBox="0 0 603.12 774">
      <DefsHoja />
      <Caja x={10} y={10} w={100} h={80} doble />
      <Encabezado x={10} y={10} w={100} texto="Fuerza" />
      <CirculoAtributo cx={40} cy={50} />
      <EscudoCA x={200} y={10} w={40} h={50} />
      <Medallon x={260} y={10} w={40} h={60} divisor={0.58} />
      <Banda x={10} y={100} w={580} />
      <Reticula x={10} y={120} w={100} h={50} tipo="rejilla" />
    </svg>,
  );
  const grupos = container.querySelectorAll("svg > g");
  expect(grupos.length).toBe(7);
  grupos.forEach((g) => expect(g.getAttribute("aria-hidden")).toBe("true"));
  expect(container.querySelector("text")?.textContent).toBe("FUERZA");
  expect(container.querySelectorAll("path").length).toBeGreaterThan(2);
  expect(container.querySelector(`#${ID_PUNTOS}`)).not.toBeNull();
  expect(container.querySelector(`#${ID_REJILLA}`)).not.toBeNull();
  expect(container.querySelector(".hoja-reticula rect")?.getAttribute("fill")).toBe(`url(#${ID_REJILLA})`);
});
