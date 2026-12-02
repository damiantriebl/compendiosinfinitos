import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FIELDS } from "../../generated/fields.gen";
import { WithSheet } from "../../primitives/test-utils";
import { renderPage1 } from "./index";
import { renderRightColumn, RIGHT_COLUMN_SECTIONS, RightColumnDecoration } from "./right-column";
import { renderTraining, TRAINING_SECTIONS, TrainingDecoration } from "./training";

afterEach(cleanup);

const of = (sections: readonly string[]) => FIELDS.filter((f) => sections.includes(f.section));

test("no page 1 field falls back to the generic control", () => {
  for (const field of FIELDS.filter((f) => f.page === 1)) {
    expect(renderPage1(field), field.key).not.toBeUndefined();
  }
});

test("each render covers only its own sections", () => {
  const right = of(RIGHT_COLUMN_SECTIONS);
  const footer = of(TRAINING_SECTIONS);
  expect(right.length).toBe(4 + 6 * 4 + 2 + 1 + 1);
  expect(footer.length).toBe(6);
  for (const f of FIELDS) {
    expect(renderRightColumn(f) !== undefined, f.key).toBe(right.includes(f));
    expect(renderTraining(f) !== undefined, f.key).toBe(footer.includes(f));
  }
});

test("controls have name, data-pdf-id and the right type", () => {
  const own = [...of(RIGHT_COLUMN_SECTIONS), ...of(TRAINING_SECTIONS)];
  const { container } = render(
    <WithSheet>{own.map((f) => <div key={f.key}>{renderPage1(f)}</div>)}</WithSheet>,
  );
  for (const field of own) {
    const el = container.querySelector(`[name="${field.key}"]`);
    expect(el?.getAttribute("data-pdf-id"), field.key).toBe(field.pdfId);
  }
  expect(container.querySelector('[name="initiative"]')?.className).toContain("sheet-field--number");
  expect(container.querySelector('[name="weapons_and_cantrips.2.damage_type"]')?.className).toContain(
    "sheet-field--line",
  );
  expect(container.querySelector('[name="feats"]')?.tagName).toBe("TEXTAREA");
  expect(container.querySelector('[name="weapons"]')?.tagName).toBe("TEXTAREA");
  expect(container.querySelector('[name="shields"]')?.closest(".sheet-marker")?.getAttribute("data-shape")).toBe(
    "diamond",
  );
});

test("the decoration has section titles and column captions", () => {
  const { container } = render(
    <svg>
      <RightColumnDecoration />
      <TrainingDecoration />
    </svg>,
  );
  const texts = [...container.querySelectorAll("text")].map((t) => t.textContent);
  const all = texts.join(" | ");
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
    expect(all, t).toContain(t);
  }
  for (const t of ["Nombre", "Bonif. atq./CD", "Daño y tipo", "Notas", "Ligeras", "Medias", "Pesadas", "Escudos"]) {
    expect(texts, t).toContain(t);
  }
  expect(container.querySelectorAll(".sheet-stat")).toHaveLength(4);
});
