import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FIELDS } from "../../generated/fields.gen";
import { WithSheet } from "../../primitives/test-utils";
import { Dnd2024Sheet } from "../Dnd2024Sheet";
import { Page3Decoration, renderPage3 } from "./index";

afterEach(cleanup);

const page3 = FIELDS.filter((f) => f.page === 3);
const page3Region = () => screen.queryByRole("region", { name: "Hoja de personaje, página 3" });

test("every page 3 field has its own control, and no other page is drawn here", () => {
  for (const field of page3) expect(renderPage3(field), field.key).not.toBeUndefined();
  for (const field of FIELDS.filter((f) => f.page !== 3)) expect(renderPage3(field), field.key).toBeUndefined();
  const { container } = render(<WithSheet>{page3.map((f) => <div key={f.key}>{renderPage3(f)}</div>)}</WithSheet>);
  for (const field of page3) {
    const control = container.querySelector(`[name="${field.key}"]`);
    expect(control?.tagName, field.key).toBe("TEXTAREA");
    expect(control?.getAttribute("data-pdf-id"), field.key).toBe(field.pdfId);
  }
});

test("the full story renders Markdown", () => {
  render(
    <WithSheet initial={{ chronicle: "### La mina\n\nPerdió un **ojo**." }}>
      {renderPage3(page3.find((f) => f.key === "chronicle")!)}
    </WithSheet>,
  );
  const view = screen.getByTestId("chronicle-markdown");
  expect(view.querySelector("h3")?.textContent).toBe("La mina");
  expect(view.querySelector("strong")?.textContent).toBe("ojo");
});

test("the decoration has the four titles", () => {
  const { container } = render(
    <svg>
      <Page3Decoration />
    </svg>,
  );
  const all = [...container.querySelectorAll("text")].map((t) => t.textContent).join(" | ");
  for (const t of ["HISTORIA COMPLETA", "OBJETOS MÁGICOS", "POCIONES", "PERGAMINOS"]) expect(all, t).toContain(t);
});

test("without page 3 content there are only two pages and a button to add the third", () => {
  render(<Dnd2024Sheet initial={{ name: "Dagna" }} />);
  expect(page3Region()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Agregar hoja de historia y tesoro" }));
  expect(page3Region()).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Agregar hoja de historia y tesoro" })).toBeNull();
});

test("page 3 shows up as soon as one of its fields has text, and stays while it is emptied", () => {
  const { rerender } = render(<Dnd2024Sheet liveValues={{ name: "Dagna" }} />);
  expect(page3Region()).toBeNull();
  rerender(<Dnd2024Sheet liveValues={{ name: "Dagna", potions: "Poción de curación ×2" }} />);
  expect(page3Region()).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox", { name: "Pociones" }), { target: { value: "" } });
  expect(page3Region()).toBeTruthy();
});

test("read-only without page 3 content shows neither the page nor the button", () => {
  render(<Dnd2024Sheet initial={{ name: "Dagna" }} readOnly />);
  expect(page3Region()).toBeNull();
  expect(screen.queryByRole("button", { name: "Agregar hoja de historia y tesoro" })).toBeNull();
});

test("a portrait opens page 3 on its own and sits beside the full story, also read-only", () => {
  render(<Dnd2024Sheet initial={{ name: "Dagna" }} readOnly portrait={<img alt="Retrato de Dagna" />} />);
  const page = page3Region();
  expect(page).toBeTruthy();
  expect(page!.querySelector(".sheet-markdown__inset img")?.getAttribute("alt")).toBe("Retrato de Dagna");
});
