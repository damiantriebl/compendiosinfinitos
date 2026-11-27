import { expect, test } from "vitest";
import { posicion, pt } from "./medidas";

test("pt escala con --hoja-pt", () => {
  expect(pt(12)).toBe("calc(12 * var(--hoja-pt))");
  expect(posicion([1, 2, 3, 4]).width).toBe("calc(3 * var(--hoja-pt))");
});
