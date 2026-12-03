import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SheetProvider } from "../state";
import { NumberField } from "./number-field";
import { isPartial, normalize, stepped, type NumberFormat } from "./number-format";
import { SelectField } from "./select-field";
import { testField, WithSheet } from "./test-utils";

afterEach(cleanup);

const LEVEL: NumberFormat = { kind: "int", min: 1, max: 20 };
const BONUS: NumberFormat = { kind: "signed", min: -10, max: 30 };
const SPEED: NumberFormat = { kind: "distance" };
const CANTRIP: NumberFormat = { kind: "cantrip" };

describe("number formats", () => {
  it("only accepts what fits while typing", () => {
    expect(isPartial(LEVEL, "abc", "es")).toBe(false);
    expect(isPartial(LEVEL, "1a", "es")).toBe(false);
    expect(isPartial(LEVEL, "-1", "es")).toBe(false);
    expect(isPartial(LEVEL, "", "es")).toBe(true);
    expect(isPartial(LEVEL, "12", "es")).toBe(true);
    expect(isPartial(LEVEL, "123", "es")).toBe(false);
    expect(isPartial(BONUS, "+", "es")).toBe(true);
    expect(isPartial(BONUS, "-3", "es")).toBe(true);
    expect(isPartial(BONUS, "−3", "es")).toBe(true);
    expect(isPartial(BONUS, "+3a", "es")).toBe(false);
    expect(isPartial(SPEED, "10,5 m", "es")).toBe(true);
    expect(isPartial(SPEED, "9 ", "es")).toBe(true);
    expect(isPartial(SPEED, "30 f", "en")).toBe(true);
    expect(isPartial(SPEED, "9 km", "es")).toBe(false);
    expect(isPartial(CANTRIP, "T", "es")).toBe(true);
    expect(isPartial(CANTRIP, "C", "en")).toBe(true);
    expect(isPartial(CANTRIP, "10", "es")).toBe(false);
  });

  it("normalizes on blur: clamps to the range and writes the canonical form", () => {
    expect(normalize(LEVEL, "25", "es")).toBe("20");
    expect(normalize(LEVEL, "0", "es")).toBe("1");
    expect(normalize(LEVEL, "", "es")).toBe("");
    expect(normalize(BONUS, "3", "es")).toBe("+3");
    expect(normalize(BONUS, "−2", "es")).toBe("-2");
    expect(normalize(BONUS, "+", "es")).toBe("");
    expect(normalize(SPEED, "9", "es")).toBe("9 m");
    expect(normalize(SPEED, "10.5", "pt")).toBe("10,5 m");
    expect(normalize(SPEED, "30", "en")).toBe("30 ft");
    expect(normalize(CANTRIP, "0", "es")).toBe("T");
  });

  it("steps with the arrows", () => {
    expect(stepped(LEVEL, "3", 1, 1, "es")).toBe("4");
    expect(stepped(LEVEL, "20", 1, 1, "es")).toBe("20");
    expect(stepped(LEVEL, "", 1, 1, "es")).toBe("1");
    expect(stepped(LEVEL, "15", 1, 10, "es")).toBe("20");
    expect(stepped(BONUS, "+0", 1, 1, "es")).toBe("+1");
    expect(stepped(BONUS, "+0", -1, 1, "es")).toBe("-1");
    expect(stepped(SPEED, "9 m", 1, 1, "es")).toBe("10,5 m");
    expect(stepped(SPEED, "10 m", -1, 1, "es")).toBe("9 m");
    expect(stepped(SPEED, "30 ft", 1, 1, "en")).toBe("35 ft");
    expect(stepped(CANTRIP, "T", 1, 1, "es")).toBe("1");
    expect(stepped(CANTRIP, "1", -1, 1, "es")).toBe("T");
  });
});

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, unknown>;

function renderNumber(format: NumberFormat, initial: Record<string, string> = {}, readOnly = false) {
  render(
    <WithSheet initial={initial} readOnly={readOnly}>
      <NumberField field={testField({ key: "level", label: "Nivel" })} format={format} />
    </WithSheet>,
  );
  return screen.getByRole("spinbutton", { name: "Nivel" }) as HTMLInputElement;
}

describe("NumberField", () => {
  it("letters don't get in", () => {
    const input = renderNumber(LEVEL, { level: "3" });
    fireEvent.change(input, { target: { value: "abc" } });
    expect(input.value).toBe("3");
    fireEvent.change(input, { target: { value: "3a" } });
    expect(readState().level).toBe("3");
    fireEvent.change(input, { target: { value: "12" } });
    expect(readState().level).toBe("12");
  });

  it("arrows go up and down within the range; Shift goes by ten", () => {
    const input = renderNumber(LEVEL, { level: "3" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("4");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.value).toBe("2");
    fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
    expect(input.value).toBe("12");
    fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
    expect(input.value).toBe("20");
    expect(input.getAttribute("aria-valuenow")).toBe("20");
    expect(input.getAttribute("aria-valuemax")).toBe("20");
  });

  it("blur clamps and formats; signed values keep their sign", () => {
    const level = renderNumber(LEVEL, { level: "3" });
    fireEvent.change(level, { target: { value: "99" } });
    fireEvent.blur(level);
    expect(level.value).toBe("20");
    cleanup();
    const bonus = renderNumber(BONUS, { level: "+0" });
    fireEvent.keyDown(bonus, { key: "ArrowUp" });
    expect(bonus.value).toBe("+1");
    fireEvent.change(bonus, { target: { value: "5" } });
    fireEvent.blur(bonus);
    expect(bonus.value).toBe("+5");
  });

  it("speed moves by 1.5 m in Spanish and 5 ft in English", () => {
    const es = renderNumber(SPEED, { level: "9 m" });
    fireEvent.keyDown(es, { key: "ArrowUp" });
    expect(es.value).toBe("10,5 m");
    cleanup();
    render(
      <SheetProvider initial={{ speed: "30 ft" }} locale="en">
        <NumberField field={testField({ key: "speed", label: "Speed" })} format={SPEED} />
      </SheetProvider>,
    );
    const en = screen.getByRole("spinbutton", { name: "Speed" }) as HTMLInputElement;
    fireEvent.keyDown(en, { key: "ArrowDown" });
    expect(en.value).toBe("25 ft");
  });

  it("read-only: arrows do nothing", () => {
    const input = renderNumber(LEVEL, { level: "3" }, true);
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("3");
    expect(input.readOnly).toBe(true);
  });
});

describe("SelectField", () => {
  const SIZES = [
    { value: "P", label: "Pequeño" },
    { value: "M", label: "Mediano" },
  ];

  it("shows the short value and lists the full names; only listed values can be chosen", () => {
    render(
      <WithSheet initial={{ size: "M" }}>
        <SelectField field={testField({ key: "size", label: "Tamaño" })} options={SIZES} />
      </WithSheet>,
    );
    const select = screen.getByRole("combobox", { name: "Tamaño" }) as HTMLSelectElement;
    expect(select.getAttribute("data-pdf-id")).toBe("text_test");
    expect([...select.options].map((o) => o.text)).toEqual(["—", "Pequeño (P)", "Mediano (M)"]);
    fireEvent.change(select, { target: { value: "P" } });
    expect(readState().size).toBe("P");
  });

  it("keeps a value that is not on the list (from an old sheet)", () => {
    render(
      <WithSheet initial={{ size: "Enorme" }}>
        <SelectField field={testField({ key: "size", label: "Tamaño" })} options={SIZES} />
      </WithSheet>,
    );
    const select = screen.getByRole("combobox", { name: "Tamaño" }) as HTMLSelectElement;
    expect(select.value).toBe("Enorme");
  });

  it("is disabled on a read-only sheet", () => {
    render(
      <WithSheet initial={{ size: "M" }} readOnly>
        <SelectField field={testField({ key: "size", label: "Tamaño" })} options={SIZES} />
      </WithSheet>,
    );
    expect((screen.getByRole("combobox", { name: "Tamaño" }) as HTMLSelectElement).disabled).toBe(true);
  });
});
