import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FIELDS_BY_KEY } from "../../generated/fields.gen";
import { WithSheet } from "../../primitives/test-utils";
import type { FieldOptions, SheetValues } from "../../types";
import { CLASS_DATA_KEY, classRowErrors, classRowsToValues, readClassRows } from "./class-editor";
import { renderHeader } from "./header";

afterEach(cleanup);

const OPTIONS: FieldOptions = {
  class: ["Bárbaro", "Guerrero", "Mago", "Civil"],
  subclass: ["Campeón", "Evocador", "Senda del Berserker"],
  "subclass@Guerrero": ["Campeón"],
  "subclass@Mago": ["Evocador"],
};

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, string>;

function renderIdentity(initial: SheetValues = {}, { readOnly = false } = {}) {
  render(
    <WithSheet initial={initial} options={OPTIONS} readOnly={readOnly}>
      {renderHeader(FIELDS_BY_KEY.class)}
      {renderHeader(FIELDS_BY_KEY.level)}
      {renderHeader(FIELDS_BY_KEY.subclass)}
    </WithSheet>,
  );
  return screen.getByRole("textbox", { name: "Clase" }) as HTMLInputElement;
}

const dialog = () => screen.getByRole("dialog", { name: "Clases del personaje" });
/** Inputs de clase del panel, en orden de fila. */
const classInputs = () => within(dialog()).getAllByRole("combobox", { name: "Clase" }) as HTMLInputElement[];
const levelInputs = () => within(dialog()).getAllByRole("spinbutton", { name: "Nivel" }) as HTMLInputElement[];
const done = () => within(dialog()).getByRole("button", { name: "Listo" });

describe("rows ↔ sheet text", () => {
  it("reads single class (level from the level field) and multiclass (levels in the text)", () => {
    expect(readClassRows({ class: "Guerrero", level: "4", subclass: "Campeón" })).toEqual([
      { name: "Guerrero", level: 4, subclass: "Campeón" },
    ]);
    expect(readClassRows({ class: "Guerrero 3 / Mago 2", subclass: "— / Evocador" })).toEqual([
      { name: "Guerrero", level: 3, subclass: "" },
      { name: "Mago", level: 2, subclass: "Evocador" },
    ]);
    expect(readClassRows({ class: "Artificiero", level: "2", [CLASS_DATA_KEY]: '{"Artificiero":{"hd":10,"saves":["INT","XYZ"],"cast":"INT"}}' }))
      .toEqual([{ name: "Artificiero", level: 2, subclass: "", homebrew: { hd: 10, saves: ["INT"], cast: "INT" } }]);
  });

  it("writes the visible fields and the homebrew data", () => {
    expect(classRowsToValues([{ name: "Guerrero", level: 4, subclass: "Campeón" }])).toEqual({
      class: "Guerrero", level: "4", subclass: "Campeón", [CLASS_DATA_KEY]: "",
    });
    expect(classRowsToValues([
      { name: "Guerrero", level: 3, subclass: "" },
      { name: "Artificiero", level: 2, subclass: "Alquimista", homebrew: { hd: 8, saves: ["INT", "CON"] } },
    ])).toEqual({
      class: "Guerrero 3 / Artificiero 2", level: "5", subclass: "— / Alquimista",
      [CLASS_DATA_KEY]: JSON.stringify({ Artificiero: { hd: 8, saves: ["INT", "CON"] } }),
    });
  });

  it("errors: empty class, level out of range, more than 20 in total, more than 2 saves", () => {
    expect(classRowErrors([{ name: "Guerrero", level: 20, subclass: "" }], "es")).toEqual([]);
    expect(classRowErrors([{ name: "", level: 1, subclass: "" }], "es")).toHaveLength(1);
    expect(classRowErrors([{ name: "Guerrero", level: 0, subclass: "" }], "es")).toHaveLength(1);
    expect(classRowErrors([{ name: "Guerrero", level: 15, subclass: "" }, { name: "Mago", level: 6, subclass: "" }], "es"))
      .toEqual(["La suma de niveles no puede pasar de 20 (ahora: 21)."]);
    expect(classRowErrors([{ name: "X", level: 1, subclass: "", homebrew: { hd: 8, saves: ["STR", "DEX", "CON"] } }], "es"))
      .toHaveLength(1);
  });
});

describe("ClassField", () => {
  it("the class is not typed by hand: clicking opens the panel, choosing applies with «Listo»", () => {
    const input = renderIdentity({ class: "Civil", level: "1" });
    expect(input.readOnly).toBe(true);
    expect(input.getAttribute("data-pdf-id")).toBe(FIELDS_BY_KEY.class.pdfId);
    fireEvent.click(input);
    const [name] = classInputs();
    fireEvent.change(name!, { target: { value: "Gue" } });
    fireEvent.click(within(dialog()).getByRole("option", { name: "Guerrero" }));
    fireEvent.keyDown(levelInputs()[0]!, { key: "ArrowUp" });
    fireEvent.keyDown(levelInputs()[0]!, { key: "ArrowUp" });
    fireEvent.click(done());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(readState()).toMatchObject({ class: "Guerrero", level: "3", subclass: "" });
  });

  it("an empty sheet opens one row at level 1: choosing a class is enough for «Listo»", () => {
    fireEvent.click(renderIdentity({}));
    expect(levelInputs()[0]!.value).toBe("1");
    fireEvent.change(classInputs()[0]!, { target: { value: "Guerrero" } });
    expect((done() as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(done());
    expect(readState()).toMatchObject({ class: "Guerrero", level: "1" });
  });

  it("the subclass list follows the class", () => {
    renderIdentity({ class: "Mago", level: "3" });
    const subclass = screen.getByRole("combobox", { name: /subclase/i });
    fireEvent.keyDown(subclass, { key: "ArrowDown" });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Evocador"]);
  });

  it("without a class the subclass is closed: no list, read-only, says to choose a class", () => {
    renderIdentity({});
    expect(screen.queryByRole("combobox", { name: /subclase/i })).toBeNull();
    const subclass = screen.getByRole("textbox", { name: /subclase/i }) as HTMLInputElement;
    expect(subclass.readOnly).toBe(true);
    expect(subclass.title).toBe("Elegí una clase primero");
  });

  it("a homebrew class has no subclass list (other classes' subclasses are never offered)", () => {
    renderIdentity({ class: "Artificiero", level: "2" });
    expect(screen.queryByRole("combobox", { name: /subclase/i })).toBeNull();
    expect((screen.getByRole("textbox", { name: /subclase/i }) as HTMLInputElement).readOnly).toBe(false);
  });

  it("multiclass: «Agregar clase» adds a row; the level is the sum and is edited in the panel", () => {
    renderIdentity({ class: "Guerrero", level: "3" });
    fireEvent.click(screen.getByRole("textbox", { name: "Clase" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: /Agregar clase/ }));
    const names = classInputs();
    expect(names).toHaveLength(2);
    fireEvent.change(names[1]!, { target: { value: "Mago" } });
    fireEvent.keyDown(levelInputs()[1]!, { key: "ArrowUp" });
    fireEvent.click(done());
    expect(readState()).toMatchObject({ class: "Guerrero 3 / Mago 2", level: "5" });
    const level = screen.getByRole("spinbutton", { name: /nivel/i }) as HTMLInputElement;
    expect(level.readOnly).toBe(true);
    expect(level.title).toBe("Se edita en Clase");
    fireEvent.keyDown(level, { key: "ArrowUp" });
    expect(level.value).toBe("5");
  });

  it("a total above 20 can't be applied", () => {
    renderIdentity({ class: "Guerrero 15 / Mago 5", subclass: "" });
    fireEvent.click(screen.getByRole("textbox", { name: "Clase" }));
    fireEvent.keyDown(levelInputs()[1]!, { key: "ArrowUp" });
    expect(within(dialog()).getByRole("alert").textContent).toContain("ahora: 21");
    expect((done() as HTMLButtonElement).disabled).toBe(true);
  });

  it("a class that is not on the list is homebrew: hit die, saves and spellcasting go to extra.class_data", () => {
    renderIdentity({ class: "Civil", level: "2" });
    fireEvent.click(screen.getByRole("textbox", { name: "Clase" }));
    fireEvent.change(classInputs()[0]!, { target: { value: "Artificiero" } });
    const homebrew = within(dialog()).getByRole("group", { name: /Clase propia/ });
    fireEvent.change(within(homebrew).getByRole("combobox", { name: "Dado de golpe" }), { target: { value: "10" } });
    fireEvent.change(within(homebrew).getByRole("combobox", { name: "Lanzamiento" }), { target: { value: "INT" } });
    fireEvent.click(within(homebrew).getByRole("checkbox", { name: "Inteligencia" }));
    fireEvent.click(within(homebrew).getByRole("checkbox", { name: "Constitución" }));
    fireEvent.click(within(homebrew).getByRole("checkbox", { name: "Sabiduría" }));
    expect(within(dialog()).getByRole("alert").textContent).toContain("hasta 2 salvaciones");
    fireEvent.click(within(homebrew).getByRole("checkbox", { name: "Sabiduría" }));
    fireEvent.click(done());
    expect(readState()).toMatchObject({
      class: "Artificiero",
      level: "2",
      [CLASS_DATA_KEY]: JSON.stringify({ Artificiero: { hd: 10, saves: ["CON", "INT"], cast: "INT" } }),
    });
  });

  it("Escape closes without changes", () => {
    renderIdentity({ class: "Guerrero", level: "3" });
    fireEvent.click(screen.getByRole("textbox", { name: "Clase" }));
    fireEvent.change(classInputs()[0]!, { target: { value: "Mago" } });
    fireEvent.keyDown(dialog(), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(readState().class).toBe("Guerrero");
  });

  it("read-only sheet: the panel never opens", () => {
    const input = renderIdentity({ class: "Guerrero", level: "3" }, { readOnly: true });
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
