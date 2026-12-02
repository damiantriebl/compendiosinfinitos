import { expect, test } from "vitest";
import { position, pt } from "./measurements";

test("pt scales with --sheet-pt", () => {
  expect(pt(12)).toBe("calc(12 * var(--sheet-pt))");
  expect(position([1, 2, 3, 4]).width).toBe("calc(3 * var(--sheet-pt))");
});
