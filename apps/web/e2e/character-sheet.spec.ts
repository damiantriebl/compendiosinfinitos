import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/** Campos esperados, leídos directo del mapa (la fuente de verdad), no del código generado. */
interface MapField {
  key: string;
  pdf_id: string;
  bbox: [number, number, number, number];
  page: number;
}

const map = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../packages/character-sheet/source/dnd-2024-sheet.map.json"), "utf8"),
);
const ALL: (MapField & { pdf: boolean })[] = [];
for (const page of map.pages) {
  for (const s of page.sections) {
    if (s.kind === "table") {
      for (const row of s.rows) {
        for (const c of row.cells) {
          ALL.push({ key: `${s.key}.${row.row}.${c.key}`, pdf_id: c.pdf_id, bbox: c.bbox, page: page.page, pdf: page.pdf !== false });
        }
      }
    } else {
      for (const f of s.fields) ALL.push({ key: f.key, pdf_id: f.pdf_id, bbox: f.bbox, page: page.page, pdf: page.pdf !== false });
    }
  }
}
/** Las 2 páginas del PDF oficial: las que tiene siempre la hoja. */
const EXPECTED = ALL.filter((f) => f.pdf);
/** La página 3 (propia, `pdf: false`): solo aparece con contenido o con «Agregar hoja de historia y tesoro». */
const EXTRA = ALL.filter((f) => !f.pdf);
const WIDTH_PT = 603.12;
const HEIGHT_PT = 774;

test.beforeEach(async ({ page }) => {
  await page.goto("/es/personajes");
  await expect(page.locator(".sheet-page")).toHaveCount(2);
});

test("there are 410 controls with unique name and data-pdf-id matching the map", async ({ page }) => {
  const controls = page.locator(".sheet [data-pdf-id]");
  await expect(controls).toHaveCount(410);
  const pairs = await controls.evaluateAll((els) =>
    els.map((el) => ({ name: el.getAttribute("name"), pdf: el.getAttribute("data-pdf-id") })),
  );
  expect(new Set(pairs.map((p) => p.name)).size).toBe(410);
  expect(new Set(pairs.map((p) => p.pdf)).size).toBe(410);
  const actual = new Map(pairs.map((p) => [p.name, p.pdf]));
  for (const e of EXPECTED) expect(actual.get(e.key), e.key).toBe(e.pdf_id);
});

/** Lo que está fuera de su bbox (±1 pt) o en otra página. Todas las páginas miden lo mismo. */
async function misplaced(page: Page, expected: MapField[], pages: number): Promise<string[]> {
  const measures = await page.evaluate(() => {
    const pages = [...document.querySelectorAll<HTMLElement>(".sheet-page")].map((p) => {
      const r = p.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    const controls = [...document.querySelectorAll<HTMLElement>(".sheet [data-pdf-id]")].map((el) => {
      const r = el.getBoundingClientRect();
      const page = el.closest(".sheet-page");
      const index = [...document.querySelectorAll(".sheet-page")].indexOf(page!);
      return { name: el.getAttribute("name")!, index, x: r.x, y: r.y, w: r.width, h: r.height };
    });
    return { pages, controls };
  });

  expect(measures.pages).toHaveLength(pages);
  const scale = measures.pages[0]!.width / WIDTH_PT;
  for (const p of measures.pages) {
    expect(p.width / WIDTH_PT).toBeCloseTo(scale, 5);
    expect(Math.abs(p.height / scale - HEIGHT_PT)).toBeLessThanOrEqual(1);
  }

  const byName = new Map(measures.controls.map((c) => [c.name, c]));
  const errors: string[] = [];
  for (const e of expected) {
    const c = byName.get(e.key);
    if (!c) {
      errors.push(`${e.key}: no está`);
      continue;
    }
    if (c.index !== e.page - 1) errors.push(`${e.key}: está en la página ${c.index + 1}`);
    const page = measures.pages[c.index]!;
    const actual = [(c.x - page.x) / scale, (c.y - page.y) / scale, c.w / scale, c.h / scale];
    actual.forEach((v, i) => {
      if (Math.abs(v - e.bbox[i]!) > 1) errors.push(`${e.key}[${i}]: ${v.toFixed(2)} ≠ ${e.bbox[i]}`);
    });
  }
  return errors;
}

test("each control sits on its bbox (±1 pt)", async ({ page }) => {
  expect(await misplaced(page, EXPECTED, 2)).toEqual([]);
});

test("page 3 opens with its own 4 controls, each on its bbox", async ({ page }) => {
  expect(EXTRA.map((f) => f.key)).toEqual(["chronicle", "magic_items", "potions", "scrolls"]);
  await page.getByRole("button", { name: "Agregar hoja de historia y tesoro" }).click();
  await expect(page.locator(".sheet-page")).toHaveCount(3);
  await expect(page.locator(".sheet [data-pdf-id]")).toHaveCount(410 + EXTRA.length);
  for (const e of EXTRA) await expect(page.locator(`[name="${e.key}"]`)).toHaveAttribute("data-pdf-id", e.pdf_id);
  expect(await misplaced(page, EXTRA, 3)).toEqual([]);
});

test("no raster images inside the sheet", async ({ page }) => {
  const findings = await page.evaluate(() => {
    const sheet = document.querySelector(".sheet")!;
    const out: string[] = [];
    if (sheet.querySelector("img, image, picture, canvas")) out.push("hay <img>/<image>/<picture>/<canvas>");
    for (const el of [sheet, ...sheet.querySelectorAll("*")]) {
      for (const pseudo of [null, "::before", "::after"]) {
        const background = getComputedStyle(el, pseudo).backgroundImage;
        if (/url\(/.test(background)) out.push(`${el.tagName}${pseudo ?? ""}: ${background.slice(0, 80)}`);
      }
    }
    return out;
  });
  expect(findings).toEqual([]);
});

test("typing the name and checking a death save success updates their values", async ({ page }) => {
  const name = page.locator('[name="name"]');
  await name.fill("Aelar Brisaveloz");
  await expect(name).toHaveValue("Aelar Brisaveloz");

  const success = page.locator('[name="death_success_1"]');
  await expect(success).not.toBeChecked();
  await success.check();
  await expect(success).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Éxito 1" })).toBeChecked();
});
