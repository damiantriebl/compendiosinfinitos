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

test("a NUL character in the search or the subtype is ignored", async ({ page }) => {
  const response = await page.goto("/es/bestiario?q=%00&subtipo=%00");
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

test("the row sentence puts the type first and agrees in gender", async ({ page }) => {
  // La búsqueda también trae el enjambre («Enjambre de murciélagos»), que va después por VD.
  await page.goto("/es/bestiario?q=murci");
  await expect(row(page, "Murciélago").first()).toHaveAttribute("aria-label", "Murciélago, VD 0, bestia diminuta, CA 12, PG 1");
  await page.goto("/pt/bestiario?q=morceg");
  await expect(row(page, "Morcego").first()).toHaveAttribute("aria-label", "Morcego, ND 0, fera miúda, CA 12, PV 1");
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

// ── La página de cada criatura ───────────────────────────────

test("an SRD creature has a single sheet with the book look", async ({ page }) => {
  await page.goto("/es/bestiario/204-tarasca");
  await expect(page.getByRole("heading", { level: 2, name: "Tarasca" })).toBeVisible();
  // El nombre y la línea van una vez, arriba de la hoja: la ficha no los repite debajo.
  await expect(page.getByRole("heading", { name: "Tarasca" })).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toContainText("PG 697");
  await expect(page.locator(".ci-spread__page")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Bestiario" }).first()).toHaveAttribute("href", "/es/bestiario");
});

test("the Lamplighter keeps her double page, with numbers from the database", async ({ page }) => {
  await page.goto("/es/bestiario/331-farolera");
  await expect(page.locator(".ci-spread__page")).toHaveCount(2);
  const block = page.getByRole("region", { name: "Ficha de Farolera" });
  await expect(block).toContainText("PG 27 (6d8)");
  await expect(block).toContainText("Tirada de salvación de Sabiduría: CD 13, una criatura a 18 m o menos.");
});

test("a wrong slug redirects to the right one", async ({ page }) => {
  await page.goto("/en/bestiary/204-tarasca");
  await expect(page).toHaveURL(/\/en\/bestiary\/204-tarrasque$/);
  await page.goto("/es/bestiario/204");
  await expect(page).toHaveURL(/\/es\/bestiario\/204-tarasca$/);
});

test("old links still reach their creature", async ({ page }) => {
  await page.goto("/es/bestiario/cenizo");
  await expect(page).toHaveURL(/\/es\/bestiario\/332-cenizo$/);
  await page.goto("/en/bestiary/ashwalker");
  await expect(page.getByRole("region", { name: "Ashwalker stat block" })).toContainText("Speed 40 ft., Burrow 20 ft.");
});

test("an unknown creature is a 404", async ({ page }) => {
  expect((await page.goto("/es/bestiario/9999-nadie"))?.status()).toBe(404);
  expect((await page.goto("/es/bestiario/farolera"))?.status()).toBe(404);
  // Un segmento que es una propiedad de `Object.prototype` no tiene que leerse como un link viejo.
  expect((await page.goto("/es/bestiario/constructor"))?.status()).toBe(404);
});

test("the home page links to each creature's page", async ({ page }) => {
  await page.goto("/es");
  await expect(page.locator('a[href="/es/bestiario/331-farolera"]').first()).toBeVisible();
  await expect(page.locator('a[href="/es/bestiario/332-cenizo"]').first()).toBeVisible();
});

test("creature pages point hreflang at each locale's slug", async ({ page }) => {
  await page.goto("/es/bestiario/204-tarasca");
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/bestiary\/204-tarrasque$/);
});
