import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { AbilityCircle, ArmorClassShield, Band, Box, Heading, Medallion } from "./decoration";
import { DOTS_ID, Grid, GRID_ID, SheetDefs } from "./grid";
import { beveledPath } from "./svg-common";

afterEach(cleanup);

test("beveledPath cuts the four corners", () => {
  expect(beveledPath(0, 0, 100, 50, 5)).toBe("M5,0 H95 L100,5 V45 L95,50 H5 L0,45 V5 Z");
  // el chaflán nunca supera la mitad del lado menor
  expect(beveledPath(0, 0, 10, 4, 9)).toBe("M2,0 H8 L10,2 V2 L8,4 H2 L0,2 V2 Z");
});

test("SVG pieces are decorative and the heading uses <text>", () => {
  const { container } = render(
    <svg viewBox="0 0 603.12 774">
      <SheetDefs />
      <Box x={10} y={10} w={100} h={80} double />
      <Heading x={10} y={10} w={100} text="Fuerza" />
      <AbilityCircle cx={40} cy={50} />
      <ArmorClassShield x={200} y={10} w={40} h={50} />
      <Medallion x={260} y={10} w={40} h={60} divider={0.58} />
      <Band x={10} y={100} w={580} />
      <Grid x={10} y={120} w={100} h={50} pattern="lines" />
    </svg>,
  );
  const groups = container.querySelectorAll("svg > g");
  expect(groups.length).toBe(7);
  groups.forEach((g) => expect(g.getAttribute("aria-hidden")).toBe("true"));
  expect(container.querySelector("text")?.textContent).toBe("FUERZA");
  expect(container.querySelectorAll("path").length).toBeGreaterThan(2);
  expect(container.querySelector(`#${DOTS_ID}`)).not.toBeNull();
  expect(container.querySelector(`#${GRID_ID}`)).not.toBeNull();
  expect(container.querySelector(".sheet-grid rect")?.getAttribute("fill")).toBe(`url(#${GRID_ID})`);
});
