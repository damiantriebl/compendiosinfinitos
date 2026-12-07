import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { testField, WithSheet } from "./test-utils";
import { TextField } from "./text-field";

afterEach(cleanup);

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, unknown>;
const name = testField({ key: "name", label: "Nombre" });

test("each new liveValues replaces the sheet state while the generator writes", () => {
  const { rerender } = render(
    <WithSheet initial={{ name: "Ilsa", notes: "x" }}>
      <TextField field={name} />
    </WithSheet>,
  );
  rerender(
    <WithSheet initial={{ name: "Ilsa", notes: "x" }} liveValues={{ name: "Bru" }}>
      <TextField field={name} />
    </WithSheet>,
  );
  expect((screen.getByRole("textbox", { name: "Nombre" }) as HTMLInputElement).value).toBe("Bru");
  // Es una instantánea entera: lo que no trae, deja de estar.
  expect(readState()).toEqual({ name: "Bru" });

  rerender(
    <WithSheet initial={{ name: "Ilsa", notes: "x" }} liveValues={{ name: "Brunilda", species: "Enano" }}>
      <TextField field={name} />
    </WithSheet>,
  );
  expect(readState()).toEqual({ name: "Brunilda", species: "Enano" });
});

test("the same liveValues object does not undo what was typed afterwards", () => {
  const live = { name: "Bru" };
  const { rerender } = render(
    <WithSheet liveValues={live}>
      <TextField field={name} />
    </WithSheet>,
  );
  expect(readState()).toEqual({ name: "Bru" });
  rerender(
    <WithSheet liveValues={live}>
      <TextField field={name} />
    </WithSheet>,
  );
  expect(readState()).toEqual({ name: "Bru" });
});
