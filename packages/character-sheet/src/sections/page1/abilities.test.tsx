import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, test } from "vitest";
import { FIELDS, FIELDS_BY_KEY } from "../../generated/fields.gen";
import { WithSheet } from "../../primitives/test-utils";
import { Dnd2024Sheet } from "../Dnd2024Sheet";
import { ABILITY_SECTIONS, AbilitiesDecoration, renderAbilities } from "./abilities";

afterEach(cleanup);

const own = FIELDS.filter((f) => (ABILITY_SECTIONS as readonly string[]).includes(f.section));

test("renderAbilities covers every field of the 8 sections", () => {
  expect(new Set(own.map((f) => f.section)).size).toBe(8);
  expect(own.length).toBe(1 + 6 * 4 + 18 * 2 + 1);
  for (const field of own) expect(renderAbilities(field), field.key).not.toBeUndefined();
});

test("renderAbilities returns undefined for fields of other sections", () => {
  expect(renderAbilities(FIELDS_BY_KEY.name)).toBeUndefined();
  expect(renderAbilities(FIELDS_BY_KEY.initiative)).toBeUndefined();
  expect(FIELDS.filter((f) => !own.includes(f)).every((f) => renderAbilities(f) === undefined)).toBe(true);
});

test("controls have name, data-pdf-id and the right shape", () => {
  const { container } = render(<WithSheet>{own.map((f) => <div key={f.key}>{renderAbilities(f)}</div>)}</WithSheet>);
  for (const field of own) {
    const el = container.querySelector(`[name="${field.key}"]`);
    expect(el?.getAttribute("data-pdf-id"), field.key).toBe(field.pdfId);
  }
  const shape = (k: string) =>
    container.querySelector(`[name="${k}"]`)?.closest(".sheet-marker")?.getAttribute("data-shape");
  expect(shape("heroic_inspiration")).toBe("diamond");
  expect(shape("str.save_prof")).toBe("circle");
  expect(shape("wis.perception_prof")).toBe("circle");
  // Habilidades triestado (pericia); salvaciones no.
  expect(screen.getByRole("checkbox", { name: "Competencia en Percepción" }).getAttribute("aria-describedby")).toBeTruthy();
  expect(
    screen.getByRole("checkbox", { name: "Fuerza: Competencia en salvación" }).getAttribute("aria-describedby"),
  ).toBeNull();
  expect(container.querySelector('[name="str.mod"]')?.className).toContain("sheet-field--number");
  expect(container.querySelector('[name="proficiency_bonus"]')?.className).toContain("sheet-field--number");
  // Las habilidades también son números (con signo), pero sobre la línea de escritura.
  const athletics = container.querySelector('[name="str.athletics"]');
  expect(athletics?.getAttribute("role")).toBe("spinbutton");
  expect(athletics?.className).toContain("sheet-field--line");
});

test("the decoration has the 8 cards and the skill names in Spanish", () => {
  const { container } = render(
    <svg>
      <AbilitiesDecoration />
    </svg>,
  );
  expect(container.querySelectorAll(".sheet-ability-card")).toHaveLength(6);
  expect(container.querySelector(".sheet-proficiency-bonus")).not.toBeNull();
  expect(container.querySelector(".sheet-inspiration")).not.toBeNull();
  const texts = [...container.querySelectorAll("text")].map((t) => t.textContent);
  for (const n of ["Atletismo", "Juego de manos", "Conocimiento", "arcano", "Trato con animales", "Engaño", "Persuasión"]) {
    expect(texts, n).toContain(n);
  }
  expect(texts).toContain("FUERZA");
  expect(texts.filter((t) => t === "Tirada de salvación")).toHaveLength(6);
});

describe("abilitiesAction slot", () => {
  const page1 = () => screen.getByRole("region", { name: "Hoja de personaje, página 1" });

  it("draws what it gets above the ability columns of page 1", () => {
    render(<Dnd2024Sheet initial={{ name: "Iria" }} abilitiesAction={<button type="button">Compra de puntos</button>} />);
    const button = screen.getByRole("button", { name: "Compra de puntos" });
    expect(page1().contains(button)).toBe(true);
    expect(button.closest(".sheet-abilities-action")).toBeTruthy();
  });

  it("leaves no box when there is nothing to draw", () => {
    const { container } = render(<Dnd2024Sheet initial={{ name: "Iria" }} />);
    expect(container.querySelector(".sheet-abilities-action")).toBeNull();
  });
});
