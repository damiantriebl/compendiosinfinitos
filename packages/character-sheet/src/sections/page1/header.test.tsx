import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FIELDS, FIELDS_BY_KEY } from "../../generated/fields.gen";
import { WithSheet } from "../../primitives/test-utils";
import { HEADER_SECTIONS, HeaderDecoration, renderHeader, SHIELD_KEY } from "./header";

afterEach(cleanup);

const own = FIELDS.filter((f) => (HEADER_SECTIONS as readonly string[]).includes(f.section));

test("renderHeader covers every field of the 5 header sections", () => {
  expect(new Set(own.map((f) => f.section))).toEqual(new Set(HEADER_SECTIONS));
  expect(own).toHaveLength(19);
  for (const field of own) expect(renderHeader(field), field.key).not.toBeUndefined();
});

test("renderHeader returns undefined for fields of other sections", () => {
  const others = FIELDS.filter((f) => !(HEADER_SECTIONS as readonly string[]).includes(f.section));
  expect(others.length).toBeGreaterThan(0);
  expect(renderHeader(FIELDS_BY_KEY["proficiency_bonus"])).toBeUndefined();
  for (const field of others) expect(renderHeader(field), field.key).toBeUndefined();
});

test("controls have name and data-pdf-id; the extra shield has no data-pdf-id", () => {
  const { container } = render(
    <WithSheet>
      {own.map((f) => (
        <div key={f.key}>{renderHeader(f)}</div>
      ))}
    </WithSheet>,
  );
  const withId = container.querySelectorAll("[data-pdf-id]");
  expect(withId).toHaveLength(own.length);
  for (const field of own) {
    expect(container.querySelector(`[name="${field.key}"]`)?.getAttribute("data-pdf-id")).toBe(field.pdfId);
  }
  expect(container.querySelectorAll('[data-shape="diamond"] input[data-pdf-id]')).toHaveLength(6);

  const shield = screen.getByRole("checkbox", { name: "Escudo" });
  expect(shield.getAttribute("name")).toBe(SHIELD_KEY);
  expect(shield.hasAttribute("data-pdf-id")).toBe(false);
  fireEvent.click(shield);
  expect(JSON.parse(screen.getByTestId("state").textContent ?? "{}")[SHIELD_KEY]).toBe(true);
});

test("the decoration labels every header line", () => {
  const { container } = render(
    <svg>
      <HeaderDecoration />
    </svg>,
  );
  const texts = container.textContent ?? "";
  for (const t of ["NOMBRE DEL PERSONAJE", "TRASFONDO", "SUBCLASE", "NIVEL", "PX", "ESCUDO", "TEMP", "GASTADOS", "ÉXITOS", "FALLOS"]) {
    expect(texts).toContain(t);
  }
});
