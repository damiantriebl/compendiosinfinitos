import { expect, test, type Page } from "@playwright/test";

// El Bestiario: el listado de las criaturas con filtros en la URL. Necesita la API local con `/bestiario` y el seed
// cargado (las 330 de la SRD y las 2 de «Compendios»).

test("the bestiary lists every creature by CR, 20 per page", async ({ page }) => {
  await page.goto("/es/bestiario");
  await expect(page.getByRole("heading", { level: 1, name: "Bestiario" })).toBeVisible();
  await expect(page.getByText("332 criaturas")).toBeVisible();
  await expect(page.getByText("Página 1 de 17")).toBeVisible();
  await expect(page.locator(".ci-bestiary-row")).toHaveCount(20);
  await expect(page.getByRole("heading", { name: "VD 0" })).toBeVisible();
});

test("filters live in the URL and narrow the list", async ({ page }) => {
  await page.goto("/es/bestiario");
  await page.getByLabel("Tipo", { exact: true }).selectOption("dragon");
  await page.getByLabel("VD desde").selectOption("17");
  await page.getByLabel("VD hasta").selectOption("17");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page).toHaveURL(/tipo=dragon/);
  await expect(page.getByText("3 criaturas")).toBeVisible();
  await expect(page.getByText("Dragón rojo adulto")).toBeVisible();
});

test("more filters open when one of them is set", async ({ page }) => {
  await page.goto("/es/bestiario?sentido=tremorsense");
  await expect(page.locator("details.ci-more-filters")).toHaveAttribute("open", "");
  await expect(page.getByText("7 criaturas")).toBeVisible();
});

test("invalid params are ignored", async ({ page }) => {
  const response = await page.goto("/es/bestiario?tipo=dragn&vd_min=1/3&pagina=abc&ca_min=x");
  expect(response?.status()).toBe(200);
  await expect(page.getByText("332 criaturas")).toBeVisible();
});

test("a page past the end goes to the last page", async ({ page }) => {
  await page.goto("/es/bestiario?pagina=99");
  await expect(page).toHaveURL(/pagina=17/);
});

test("no results offers to clear the filters", async ({ page }) => {
  await page.goto("/es/bestiario?vd_min=30&tipo=fey");
  await expect(page.getByText("Ninguna criatura cumple estos filtros.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Limpiar" })).toHaveAttribute("href", "/es/bestiario");
});

test("without JavaScript a row shows the link to its page", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/es/bestiario?vd_min=30");
  await page.locator(".ci-bestiary-row summary", { hasText: "Tarasca" }).click();
  await expect(page.getByRole("link", { name: "Ver página completa" })).toHaveAttribute("href", "/es/bestiario/204-tarasca");
  await context.close();
});

// ── La ficha al abrir una fila ───────────────────────────────

/** Una fila, por su `<summary>`: una vez cargada la ficha, el nombre aparece dos veces y `getByText` sería ambiguo. */
const row = (page: Page, name: string) => page.locator(".ci-bestiary-row summary", { hasText: name });

test("opening a row shows its stat block; two can be open", async ({ page }) => {
  await page.goto("/es/bestiario?vd_min=30");
  await row(page, "Tarasca").click();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toContainText("PG 697");
  await page.goto("/es/bestiario?fuente=compendios");
  await row(page, "Farolera").click();
  await row(page, "Cenizo").click();
  await expect(page.getByRole("region", { name: "Ficha de Farolera" })).toContainText("PG 27 (6d8)");
  await expect(page.getByRole("region", { name: "Ficha de Cenizo" })).toBeVisible();
});

test("reopening a row does not fetch again", async ({ page }) => {
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/bestiary/204")) calls++;
  });
  await page.goto("/es/bestiario?vd_min=30");
  await row(page, "Tarasca").click();
  await row(page, "Tarasca").click();
  await row(page, "Tarasca").click();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toBeVisible();
  expect(calls).toBe(1);
});

test("a failed stat block can be retried", async ({ page }) => {
  let fail = true;
  await page.route("**/api/bestiary/204**", (route) => (fail ? route.fulfill({ status: 502 }) : route.continue()));
  await page.goto("/es/bestiario?vd_min=30");
  await row(page, "Tarasca").click();
  await expect(page.getByText("No se pudo cargar la ficha.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver página completa" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toBeVisible();
});

test("the stat block route is cached for SRD creatures", async ({ request }) => {
  const response = await request.get("/api/bestiary/204?lang=en");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("s-maxage=3600");
  expect((await response.json()).path).toBe("/en/bestiary/204-tarrasque");
  expect((await request.get("/api/bestiary/9999999?lang=es")).status()).toBe(404);
  expect((await request.get("/api/bestiary/abc")).status()).toBe(404);
});
