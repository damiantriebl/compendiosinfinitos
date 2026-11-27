import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FIELDS } from "../../generated/fields.gen";
import { WithSheet } from "../../primitives/test-utils";
import { Page2Decoration, renderPage2 } from "./index";

afterEach(cleanup);

const page2 = FIELDS.filter((f) => f.page === 2);

test("no page 2 field falls back to the generic control", () => {
  for (const field of page2) expect(renderPage2(field), field.key).not.toBeUndefined();
  for (const field of FIELDS.filter((f) => f.page === 1)) expect(renderPage2(field), field.key).toBeUndefined();
});

test("controls have name, data-pdf-id and the right shape", () => {
  const { container } = render(<WithSheet>{page2.map((f) => <div key={f.key}>{renderPage2(f)}</div>)}</WithSheet>);
  for (const field of page2) {
    expect(container.querySelector(`[name="${field.key}"]`)?.getAttribute("data-pdf-id"), field.key).toBe(field.pdfId);
  }
  const shape = (k: string) =>
    container.querySelector(`[name="${k}"]`)?.closest(".sheet-marker")?.getAttribute("data-shape");
  expect(shape("slots_1.expended_1")).toBe("diamond");
  expect(shape("cantrips_and_spells.4.ritual")).toBe("diamond");
  expect(shape("attunement_2_active")).toBe("diamond");
  expect(container.querySelector('[name="equipment"]')?.tagName).toBe("TEXTAREA");
  expect(container.querySelector('[name="gp"]')?.className).toContain("sheet-field--number");
});

test("the decoration has titles and captions", () => {
  const { container } = render(
    <svg>
      <Page2Decoration />
    </svg>,
  );
  const all = [...container.querySelectorAll("text")].map((t) => t.textContent).join(" | ");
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
    expect(all, t).toContain(t);
  }
});
