import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { MarkdownArea } from "./markdown-area";
import { OVERFLOW_TEXT } from "./text-area";
import { WithSheet, testField } from "./test-utils";

afterEach(cleanup);

const field = testField({ key: "chronicle", label: "Historia completa", multiline: true, pdfId: "textarea_p3_chronicle", bbox: [10, 20, 300, 200], page: 3 });
const story = "### Infancia\n\nCreció entre **yunques** y *hollín*.\n\n- Tuerta\n- Desconfía de los magos\n\n<script>alert(1)</script>";

test("shows the Markdown formatted and keeps the raw text in the textarea", () => {
  const { container } = render(
    <WithSheet initial={{ chronicle: story }}>
      <MarkdownArea field={field} />
    </WithSheet>,
  );
  const view = screen.getByTestId("chronicle-markdown");
  expect(view.querySelector("h3")?.textContent).toBe("Infancia");
  expect(view.querySelector("strong")?.textContent).toBe("yunques");
  expect(view.querySelector("em")?.textContent).toBe("hollín");
  expect(view.querySelectorAll("li")).toHaveLength(2);
  // Sin HTML crudo: el <script> no se dibuja ni como elemento ni como texto.
  expect(view.querySelector("script")).toBeNull();
  expect(view.textContent).not.toContain("alert");
  const area = container.querySelector<HTMLTextAreaElement>('textarea[name="chronicle"]')!;
  expect(area.value).toBe(story);
  expect(area.getAttribute("data-pdf-id")).toBe("textarea_p3_chronicle");
});

test("focusing edits the raw text, and blurring formats it again", () => {
  const { container } = render(
    <WithSheet initial={{ chronicle: "Una **herrera**." }}>
      <MarkdownArea field={field} />
    </WithSheet>,
  );
  const area = container.querySelector<HTMLTextAreaElement>('textarea[name="chronicle"]')!;
  fireEvent.click(screen.getByTestId("chronicle-markdown"));
  fireEvent.focus(area);
  expect(screen.queryByTestId("chronicle-markdown")).toBeNull();
  fireEvent.change(area, { target: { value: "Una **herrera** tuerta." } });
  fireEvent.blur(area);
  expect(screen.getByTestId("chronicle-markdown").textContent).toBe("Una herrera tuerta.");
  expect(screen.getByTestId("state").textContent).toContain("Una **herrera** tuerta.");
});

test("read-only always shows the formatted view, even with focus", () => {
  const { container } = render(
    <WithSheet initial={{ chronicle: "Una **herrera**." }} readOnly>
      <MarkdownArea field={field} />
    </WithSheet>,
  );
  const area = container.querySelector<HTMLTextAreaElement>('textarea[name="chronicle"]')!;
  expect(area.readOnly).toBe(true);
  fireEvent.focus(area);
  expect(screen.getByTestId("chronicle-markdown").querySelector("strong")?.textContent).toBe("herrera");
});

test("empty and editable shows the textarea, ready to type", () => {
  const { container } = render(
    <WithSheet>
      <MarkdownArea field={field} />
    </WithSheet>,
  );
  expect(screen.queryByTestId("chronicle-markdown")).toBeNull();
  expect(container.querySelector('textarea[name="chronicle"]')?.className).not.toContain("sheet-markdown__source--hidden");
});

test("marks the corner when the formatted view does not fit, like TextArea", () => {
  // jsdom no tiene layout: el alto del contenido se simula, para la vista y para el textarea.
  const proto = Element.prototype;
  let height = 50;
  const sh = Object.getOwnPropertyDescriptor(proto, "scrollHeight");
  const ch = Object.getOwnPropertyDescriptor(proto, "clientHeight");
  Object.defineProperty(proto, "scrollHeight", { configurable: true, get: () => height });
  Object.defineProperty(proto, "clientHeight", { configurable: true, get: () => 100 });
  try {
    const { container } = render(
      <WithSheet initial={{ chronicle: "Corta." }}>
        <MarkdownArea field={field} />
      </WithSheet>,
    );
    const area = container.querySelector<HTMLTextAreaElement>('textarea[name="chronicle"]')!;
    expect(screen.queryByTitle(OVERFLOW_TEXT)).toBeNull();

    height = 180;
    act(() => {
      fireEvent.change(area, { target: { value: "### Larga\n\nMuchas líneas." } });
    });
    const mark = screen.getByTitle(OVERFLOW_TEXT);
    expect(area.getAttribute("aria-describedby")).toBe(mark.id);
  } finally {
    if (sh) Object.defineProperty(proto, "scrollHeight", sh);
    else delete (proto as unknown as Record<string, unknown>).scrollHeight;
    if (ch) Object.defineProperty(proto, "clientHeight", ch);
    else delete (proto as unknown as Record<string, unknown>).clientHeight;
  }
});

test("an inset is drawn once, outside the formatted view, and survives going from reading to editing", () => {
  const { container } = render(
    <WithSheet initial={{ chronicle: "Una **herrera**." }}>
      <MarkdownArea field={field} inset={<button type="button">Retrato</button>} />
    </WithSheet>,
  );
  const portrait = screen.getByRole("button", { name: "Retrato" });
  // El texto formateado lo rodea con un hueco; el botón de verdad queda fuera de la vista (que es `aria-hidden`).
  const view = screen.getByTestId("chronicle-markdown");
  expect(view.querySelector(".sheet-markdown__gap")).not.toBeNull();
  expect(view.contains(portrait)).toBe(false);
  expect(view.textContent).toBe("Una herrera.");

  fireEvent.focus(container.querySelector<HTMLTextAreaElement>('textarea[name="chronicle"]')!);
  expect(screen.queryByTestId("chronicle-markdown")).toBeNull();
  // El mismo nodo: un clic que empezó antes del cambio no se pierde.
  expect(screen.getByRole("button", { name: "Retrato" })).toBe(portrait);
});

test("without an inset there is no gap in the view", () => {
  render(
    <WithSheet initial={{ chronicle: "Una **herrera**." }}>
      <MarkdownArea field={field} />
    </WithSheet>,
  );
  expect(screen.getByTestId("chronicle-markdown").querySelector(".sheet-markdown__gap")).toBeNull();
});
