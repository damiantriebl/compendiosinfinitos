import { expect, test, type Page } from "@playwright/test";

/** Páginas de un PDF: cada una es un objeto `/Type /Page` (el árbol es `/Type /Pages`, que no cuenta). */
const countPdfPages = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g)?.length ?? 0;

/** Lo mismo que «Exportar PDF» → «Guardar como PDF»: imprime con el tamaño de página que pide el CSS. */
const exportPdf = async (page: Page) => countPdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));

// Exportar a PDF imprime solo la hoja: 2 páginas, o 3 si el personaje usa la de historia y tesoro.
test("the exported PDF has 2 pages, or 3 with the backstory & treasure page", async ({ page }) => {
  await page.goto("/es/personajes");
  await page.locator('[name="name"]').fill("Prueba de PDF");
  await expect(page.getByRole("button", { name: "Exportar PDF" })).toBeEnabled();

  // Al imprimir solo queda la hoja: ni la cabecera ni la barra de acciones.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Exportar PDF" })).toBeHidden();
  await expect(page.locator(".sheet-page")).toHaveCount(2);
  await page.emulateMedia({ media: null });
  expect(await exportPdf(page)).toBe(2);

  await page.getByRole("button", { name: "Agregar hoja de historia y tesoro" }).click();
  await page.locator('[name="chronicle"]').fill("Creció entre los muelles del puerto.");
  expect(await exportPdf(page)).toBe(3);
});

// «Imprimir conjuros»: un mazo A4 de 3 × 3 cartas, frentes y dorsos en hojas alternadas.
test("printing spells makes an A4 deck with fronts and backs", async ({ page }) => {
  // Sin diálogo de impresión: el mazo queda montado (y `data-print` puesto) hasta `afterprint`.
  await page.addInitScript(() => {
    window.print = () => document.documentElement.setAttribute("data-printed", "");
  });
  await page.goto("/es/personajes");
  await expect(page.getByRole("button", { name: "Imprimir conjuros" })).toBeDisabled();

  const spells = ["Luz", "Escudo", "Dormir"];
  for (const [i, name] of spells.entries()) {
    const field = page.locator(`[name="cantrips_and_spells.${i + 1}.name"]`);
    await field.click();
    await field.pressSequentially(name, { delay: 30 });
    await page.locator("[role=option]:visible").first().click();
  }
  await page.getByRole("button", { name: "Imprimir conjuros" }).click();
  await expect(page.locator("html[data-printed]")).toHaveCount(1);
  await expect(page.locator(".ci-deck-card")).toHaveCount(3);
  await expect(page.locator(".ci-deck-back")).toHaveCount(3);
  // Una hoja de frentes y una de dorsos.
  expect(await exportPdf(page)).toBe(2);
});
