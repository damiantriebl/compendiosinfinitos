import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Marker, skillKey } from "./marker";
import { testField, WithSheet } from "./test-utils";
import { OVERFLOW_TEXT, TextArea } from "./text-area";
import { TextField } from "./text-field";

afterEach(cleanup);

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, unknown>;

test("TextField has name, data-pdf-id, aria-label and writes to the state", () => {
  const field = testField({ key: "name", pdfId: "text_1weyj", label: "Nombre del personaje" });
  render(
    <WithSheet>
      <TextField field={field} line />
    </WithSheet>,
  );
  const input = screen.getByRole("textbox", { name: "Nombre del personaje" });
  expect(input.getAttribute("name")).toBe("name");
  expect(input.getAttribute("data-pdf-id")).toBe("text_1weyj");
  expect(input.className).toContain("sheet-field--line");
  expect(input.style.left).toBe("calc(10 * var(--sheet-pt))");
  fireEvent.change(input, { target: { value: "Ilsa" } });
  expect(readState().name).toBe("Ilsa");
});

test("a read-only sheet marks text as readonly and ignores changes, checkboxes included", () => {
  const name = testField({ key: "name", label: "Nombre" });
  const box = testField({ key: "inspiration", label: "Inspiración", type: "checkbox" });
  render(
    <WithSheet initial={{ name: "Ilsa" }} readOnly>
      <TextField field={name} />
      <Marker field={box} />
    </WithSheet>,
  );
  const input = screen.getByRole("textbox", { name: "Nombre" });
  expect(input.hasAttribute("readonly")).toBe(true);
  fireEvent.change(input, { target: { value: "Otra" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Inspiración" }));
  expect(readState()).toEqual({ name: "Ilsa" });
});

test("TextField accepts its own aria-label and a centered number variant", () => {
  render(<TextField field={testField({ key: "str.mod" })} ariaLabel="Modificador de Fuerza" number />);
  const input = screen.getByRole("textbox", { name: "Modificador de Fuerza" });
  expect(input.className).toContain("sheet-field--number");
  expect(input.style.textAlign).toBe("center");
});

test("TextArea: attributes and overflow mark when scrollHeight > clientHeight", () => {
  const field = testField({ key: "feats", pdfId: "textarea_108cwup", label: "Dotes", multiline: true });
  const proto = HTMLTextAreaElement.prototype;
  let height = 50;
  const sh = Object.getOwnPropertyDescriptor(proto, "scrollHeight");
  const ch = Object.getOwnPropertyDescriptor(proto, "clientHeight");
  Object.defineProperty(proto, "scrollHeight", { configurable: true, get: () => height });
  Object.defineProperty(proto, "clientHeight", { configurable: true, get: () => 100 });
  try {
    render(
      <WithSheet>
        <TextArea field={field} />
      </WithSheet>,
    );
    const area = screen.getByRole("textbox", { name: "Dotes" });
    expect(area.tagName).toBe("TEXTAREA");
    expect(area.getAttribute("name")).toBe("feats");
    expect(area.getAttribute("data-pdf-id")).toBe("textarea_108cwup");
    expect(screen.queryByTitle(OVERFLOW_TEXT)).toBeNull();

    height = 180;
    act(() => {
      fireEvent.change(area, { target: { value: "muchas\nlíneas\nde\ntexto" } });
    });
    const mark = screen.getByTitle(OVERFLOW_TEXT);
    expect(mark.textContent).toBe(OVERFLOW_TEXT);
    expect(area.getAttribute("aria-describedby")).toBe(mark.id);

    height = 60;
    act(() => {
      fireEvent.change(area, { target: { value: "corto" } });
    });
    expect(screen.queryByTitle(OVERFLOW_TEXT)).toBeNull();
  } finally {
    if (sh) Object.defineProperty(proto, "scrollHeight", sh);
    else delete (proto as unknown as Record<string, unknown>).scrollHeight;
    if (ch) Object.defineProperty(proto, "clientHeight", ch);
    else delete (proto as unknown as Record<string, unknown>).clientHeight;
  }
});

const checkbox = testField({
  key: "heroic_inspiration",
  label: "Inspiración heroica",
  pdfId: "checkbox_148ljtb",
  type: "checkbox",
  shape: "diamond",
  bbox: [53, 587, 10, 10],
});

test("Marker: real checkbox with attributes and shape", () => {
  const { container } = render(
    <WithSheet>
      <Marker field={checkbox} />
    </WithSheet>,
  );
  const cb = screen.getByRole("checkbox", { name: "Inspiración heroica" });
  expect(cb.getAttribute("name")).toBe("heroic_inspiration");
  expect(cb.getAttribute("data-pdf-id")).toBe("checkbox_148ljtb");
  expect(container.querySelector(".sheet-marker")?.getAttribute("data-shape")).toBe("diamond");
});

test("Marker toggles with click and with Space", () => {
  render(
    <WithSheet>
      <Marker field={checkbox} ariaLabel="Inspiración" />
    </WithSheet>,
  );
  const cb = screen.getByRole("checkbox", { name: "Inspiración" }) as HTMLInputElement;
  expect(cb.checked).toBe(false);
  fireEvent.click(cb);
  expect(cb.checked).toBe(true);
  expect(readState().heroic_inspiration).toBe(true);

  cb.focus();
  fireEvent.keyDown(cb, { key: " ", code: "Space" });
  fireEvent.keyUp(cb, { key: " ", code: "Space" });
  expect(cb.checked).toBe(false);
  expect(readState().heroic_inspiration).toBe(false);

  fireEvent.keyDown(cb, { key: " ", code: "Space" });
  expect(cb.checked).toBe(true);
});

test("tri-state Marker cycles 0 → 1 → 2 → 0 and writes both keys", () => {
  const skill = testField({
    key: "dex.stealth_prof",
    label: "Competencia en Sigilo",
    pdfId: "checkbox_stealth",
    type: "checkbox",
    shape: "circle",
    bbox: [27, 402, 6, 6],
  });
  const { container } = render(
    <WithSheet>
      <Marker field={skill} triState />
    </WithSheet>,
  );
  const cb = screen.getByRole("checkbox", { name: "Competencia en Sigilo" }) as HTMLInputElement;
  const wrapper = container.querySelector(".sheet-marker")!;
  const extra = skillKey("dex.stealth_prof");
  expect(extra).toBe("extra.expertise.dex.stealth_prof");

  expect(wrapper.getAttribute("data-state")).toBe("0");
  expect(screen.getByText("sin competencia")).toBeTruthy();

  fireEvent.click(cb);
  expect(wrapper.getAttribute("data-state")).toBe("1");
  expect(cb.checked).toBe(true);
  expect(readState()).toMatchObject({ "dex.stealth_prof": true, [extra]: false });

  fireEvent.keyDown(cb, { key: " " });
  expect(wrapper.getAttribute("data-state")).toBe("2");
  expect(cb.checked).toBe(true);
  expect(readState()).toMatchObject({ "dex.stealth_prof": true, [extra]: true });
  expect(screen.getByText("pericia")).toBeTruthy();

  fireEvent.click(cb);
  expect(wrapper.getAttribute("data-state")).toBe("0");
  expect(cb.checked).toBe(false);
  expect(readState()).toMatchObject({ "dex.stealth_prof": false, [extra]: false });
});
