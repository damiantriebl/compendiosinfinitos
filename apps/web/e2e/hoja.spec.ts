import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/** Campos esperados, leídos directo del mapa (la fuente de verdad), no del código generado. */
interface CampoMapa {
  key: string;
  pdf_id: string;
  bbox: [number, number, number, number];
  pagina: number;
}

const mapa = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../packages/hoja/fuente/hoja-dnd-2024.map.json"), "utf8"),
);
const ESPERADOS: CampoMapa[] = [];
for (const pagina of mapa.pages) {
  for (const s of pagina.sections) {
    if (s.kind === "table") {
      for (const fila of s.rows) {
        for (const c of fila.cells) {
          ESPERADOS.push({ key: `${s.key}.${fila.row}.${c.key}`, pdf_id: c.pdf_id, bbox: c.bbox, pagina: pagina.page });
        }
      }
    } else {
      for (const f of s.fields) ESPERADOS.push({ key: f.key, pdf_id: f.pdf_id, bbox: f.bbox, pagina: pagina.page });
    }
  }
}
const ANCHO_PT = 603.12;
const ALTO_PT = 774;

test.beforeEach(async ({ page }) => {
  await page.goto("/civiles");
  await expect(page.locator(".hoja-pagina")).toHaveCount(2);
});

test("hay 410 controles con name y data-pdf-id únicos que coinciden con el mapa", async ({ page }) => {
  const controles = page.locator(".hoja [data-pdf-id]");
  await expect(controles).toHaveCount(410);
  const pares = await controles.evaluateAll((els) =>
    els.map((el) => ({ name: el.getAttribute("name"), pdf: el.getAttribute("data-pdf-id") })),
  );
  expect(new Set(pares.map((p) => p.name)).size).toBe(410);
  expect(new Set(pares.map((p) => p.pdf)).size).toBe(410);
  const real = new Map(pares.map((p) => [p.name, p.pdf]));
  for (const e of ESPERADOS) expect(real.get(e.key), e.key).toBe(e.pdf_id);
});

test("cada control cae en su bbox (±1 pt)", async ({ page }) => {
  const medidas = await page.evaluate(() => {
    const paginas = [...document.querySelectorAll<HTMLElement>(".hoja-pagina")].map((p) => {
      const r = p.getBoundingClientRect();
      return { x: r.x, y: r.y, ancho: r.width, alto: r.height };
    });
    const controles = [...document.querySelectorAll<HTMLElement>(".hoja [data-pdf-id]")].map((el) => {
      const r = el.getBoundingClientRect();
      const pagina = el.closest(".hoja-pagina");
      const indice = [...document.querySelectorAll(".hoja-pagina")].indexOf(pagina!);
      return { name: el.getAttribute("name")!, indice, x: r.x, y: r.y, w: r.width, h: r.height };
    });
    return { paginas, controles };
  });

  expect(medidas.paginas).toHaveLength(2);
  const escala = medidas.paginas[0]!.ancho / ANCHO_PT;
  for (const p of medidas.paginas) {
    expect(p.ancho / ANCHO_PT).toBeCloseTo(escala, 5);
    expect(Math.abs(p.alto / escala - ALTO_PT)).toBeLessThanOrEqual(1);
  }

  const porNombre = new Map(medidas.controles.map((c) => [c.name, c]));
  const errores: string[] = [];
  for (const e of ESPERADOS) {
    const c = porNombre.get(e.key);
    if (!c) {
      errores.push(`${e.key}: no está`);
      continue;
    }
    if (c.indice !== e.pagina - 1) errores.push(`${e.key}: está en la página ${c.indice + 1}`);
    const pagina = medidas.paginas[c.indice]!;
    const real = [(c.x - pagina.x) / escala, (c.y - pagina.y) / escala, c.w / escala, c.h / escala];
    real.forEach((v, i) => {
      if (Math.abs(v - e.bbox[i]!) > 1) errores.push(`${e.key}[${i}]: ${v.toFixed(2)} ≠ ${e.bbox[i]}`);
    });
  }
  expect(errores).toEqual([]);
});

test("sin imágenes raster dentro de la hoja", async ({ page }) => {
  const hallazgos = await page.evaluate(() => {
    const hoja = document.querySelector(".hoja")!;
    const salida: string[] = [];
    if (hoja.querySelector("img, image, picture, canvas")) salida.push("hay <img>/<image>/<picture>/<canvas>");
    for (const el of [hoja, ...hoja.querySelectorAll("*")]) {
      for (const pseudo of [null, "::before", "::after"]) {
        const fondo = getComputedStyle(el, pseudo).backgroundImage;
        if (/url\(/.test(fondo)) salida.push(`${el.tagName}${pseudo ?? ""}: ${fondo.slice(0, 80)}`);
      }
    }
    return salida;
  });
  expect(hallazgos).toEqual([]);
});

test("escribir el nombre y tildar un éxito cambia sus valores", async ({ page }) => {
  const nombre = page.locator('[name="nombre"]');
  await nombre.fill("Aelar Brisaveloz");
  await expect(nombre).toHaveValue("Aelar Brisaveloz");

  const exito = page.locator('[name="exito_1"]');
  await expect(exito).not.toBeChecked();
  await exito.check();
  await expect(exito).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Éxito 1" })).toBeChecked();
});
