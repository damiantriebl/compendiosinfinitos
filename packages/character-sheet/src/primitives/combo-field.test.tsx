import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, test } from "vitest";
import { appendSegment, ComboField, lastSegment, lastSegmentName, replaceLastSegment } from "./combo-field";
import { testField, WithSheet } from "./test-utils";

afterEach(cleanup);

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, unknown>;

const CLASSES = ["Bárbaro", "Clérigo", "Guerrero", "Mago", "Civil"];
const field = testField({ key: "class", label: "Clase" });

function renderCombo(initial: Record<string, string> = {}, { readOnly = false, options = CLASSES } = {}) {
  render(
    <WithSheet initial={initial} readOnly={readOnly}>
      <ComboField field={field} options={options} multi levelKey="level" toggleLabel="Ver clases" addLabel="Agregar clase" />
    </WithSheet>,
  );
  return screen.getByRole(options.length && !readOnly ? "combobox" : "textbox", { name: "Clase" }) as HTMLInputElement;
}

const optionNames = () => screen.queryAllByRole("option").map((o) => o.textContent);

describe("segments «A 3 / B 2»", () => {
  it("lastSegment and lastSegmentName", () => {
    expect(lastSegment("Guerrero 3 / Mago 1")).toBe("Mago 1");
    expect(lastSegmentName("Guerrero 3 / Mago 1")).toBe("Mago");
    expect(lastSegmentName("Guerrero 3 / ")).toBe("");
    expect(lastSegmentName("Guerrero")).toBe("Guerrero");
  });

  it("replaceLastSegment keeps the level; a new segment in a list starts at 1", () => {
    expect(replaceLastSegment("", "Mago")).toBe("Mago");
    expect(replaceLastSegment("Civil", "Guerrero")).toBe("Guerrero");
    expect(replaceLastSegment("Civil 3", "Guerrero")).toBe("Guerrero 3");
    expect(replaceLastSegment("Guerrero 3 / ", "Mago")).toBe("Guerrero 3 / Mago 1");
    expect(replaceLastSegment("Guerrero 3 / Ma", "Mago")).toBe("Guerrero 3 / Mago 1");
    expect(replaceLastSegment("Guerrero 3 / Pícaro 2", "Mago")).toBe("Guerrero 3 / Mago 2");
  });

  it("appendSegment gives the first segment the sheet level and the rest a 1", () => {
    expect(appendSegment("Guerrero", "3")).toBe("Guerrero 3 / ");
    expect(appendSegment("Guerrero 5", "3")).toBe("Guerrero 5 / ");
    expect(appendSegment("Guerrero 3 / Mago", "3")).toBe("Guerrero 3 / Mago 1 / ");
    expect(appendSegment("  ", "3")).toBe("");
  });
});

test("the toggle opens every option; choosing one writes it to the state", () => {
  const input = renderCombo({ class: "Civil" });
  expect(input.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Ver clases" }));
  expect(input.getAttribute("aria-expanded")).toBe("true");
  expect(optionNames()).toEqual(CLASSES);
  fireEvent.click(screen.getByRole("option", { name: "Guerrero" }));
  expect(readState().class).toBe("Guerrero");
  expect(input.getAttribute("aria-expanded")).toBe("false");
});

test("typing filters by the last segment, without case or accents", () => {
  const input = renderCombo();
  fireEvent.change(input, { target: { value: "cle" } });
  expect(optionNames()).toEqual(["Clérigo"]);
  fireEvent.change(input, { target: { value: "Guerrero 3 / ma" } });
  expect(optionNames()).toEqual(["Mago"]);
});

test("a homebrew class stays as written", () => {
  const input = renderCombo();
  fireEvent.change(input, { target: { value: "Artificiero" } });
  expect(input.getAttribute("aria-expanded")).toBe("false");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(readState().class).toBe("Artificiero");
});

test("keyboard: arrows move, Enter chooses, Escape closes", () => {
  const input = renderCombo({ class: "" });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  expect(input.getAttribute("aria-expanded")).toBe("true");
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  const active = input.getAttribute("aria-activedescendant");
  expect(active && document.getElementById(active)?.textContent).toBe("Clérigo");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(readState().class).toBe("Clérigo");
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input.getAttribute("aria-expanded")).toBe("false");
});

test("«+» adds a segment with the sheet level and the next choice starts at 1", () => {
  renderCombo({ class: "Guerrero", level: "3" });
  fireEvent.click(screen.getByRole("button", { name: "Agregar clase" }));
  expect(readState().class).toBe("Guerrero 3 / ");
  fireEvent.click(screen.getByRole("option", { name: "Mago" }));
  expect(readState().class).toBe("Guerrero 3 / Mago 1");
});

test("«+» is disabled while the field is empty", () => {
  renderCombo({ class: "" });
  expect((screen.getByRole("button", { name: "Agregar clase" }) as HTMLButtonElement).disabled).toBe(true);
});

test("without options it is a plain text field", () => {
  const input = renderCombo({ class: "Civil" }, { options: [] });
  expect(input.getAttribute("role")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("listbox", { hidden: true })).toBeNull();
});

test("read-only: no buttons, no list and no changes", () => {
  const input = renderCombo({ class: "Civil" }, { readOnly: true });
  expect(input.hasAttribute("readonly")).toBe(true);
  expect(screen.queryByRole("button")).toBeNull();
  fireEvent.change(input, { target: { value: "Mago" } });
  expect(readState().class).toBe("Civil");
});

test("options come from the SheetProvider when the control has none", async () => {
  const { SheetProvider } = await import("../state");
  render(
    <SheetProvider options={{ class: ["Bardo", "Druida"] }}>
      <ComboField field={field} toggleLabel="Ver clases" />
    </SheetProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ver clases" }));
  expect(optionNames()).toEqual(["Bardo", "Druida"]);
});
