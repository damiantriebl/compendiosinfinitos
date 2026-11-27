import { expect, test, type APIRequestContext } from "@playwright/test";

/** Idiomas del selector (es, en, pt). */
const LOCALE_COUNT = 3;

/** Pide la ruta sin seguir la redirección del proxy y devuelve el destino (ruta + query). */
async function redirectOf(request: APIRequestContext, path: string, headers: Record<string, string> = {}) {
  const res = await request.get(path, { headers, maxRedirects: 0 });
  expect(res.status(), path).toBeGreaterThanOrEqual(300);
  expect(res.status(), path).toBeLessThan(400);
  const location = new URL(res.headers()["location"]!, "http://localhost");
  return location.pathname + location.search;
}

test("/ with Accept-Language pt-BR redirects to /pt", async ({ request }) => {
  expect(await redirectOf(request, "/", { "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8" })).toBe("/pt");
});

test("the NEXT_LOCALE cookie wins over Accept-Language", async ({ request }) => {
  expect(await redirectOf(request, "/", { "Accept-Language": "pt-BR", Cookie: "NEXT_LOCALE=en" })).toBe("/en");
});

test("a path without prefix is read as Spanish and redirected", async ({ request }) => {
  expect(await redirectOf(request, "/civiles", { "Accept-Language": "es-AR,es;q=0.9" })).toBe("/es/civiles");
  // Un idioma que no se ofrece cae en español; la query se conserva (Next la reescribe como `?generar=`).
  expect(await redirectOf(request, "/civiles?generar", { "Accept-Language": "fr-FR" })).toMatch(/^\/es\/civiles\?generar=?$/);
  // Con el navegador en inglés, la misma URL vieja lleva a la página en inglés.
  expect(await redirectOf(request, "/civiles", { "Accept-Language": "en-US" })).toBe("/en/civilians");
});

test("/civiles without prefix lands on /es/civiles in the browser", async ({ browser }) => {
  const context = await browser.newContext({ locale: "es-AR" });
  const page = await context.newPage();
  await page.goto("/civiles");
  await expect(page).toHaveURL(/\/es\/civiles$/);
  await context.close();
});

test("a canonical path that isn't the translated one redirects", async ({ request }) => {
  expect(await redirectOf(request, "/es/civilians")).toBe("/es/civiles");
  expect(await redirectOf(request, "/pt/sheet/primitives")).toBe("/pt/ficha/primitivas");
});

test("/en/civilians loads in English", async ({ page }) => {
  await page.goto("/en/civilians");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "Townsfolk" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate with AI" }).first()).toBeVisible();
  await expect(page).toHaveTitle("Townsfolk · Compendios Infinitos");
});

test("/pt/civis loads in Brazilian Portuguese", async ({ page }) => {
  await page.goto("/pt/civis");
  await expect(page).toHaveURL(/\/pt\/civis$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1, name: "Civis" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Gerar com IA" }).first()).toBeVisible();
});

test("pages declare their alternates (hreflang) and canonical URL", async ({ page }) => {
  await page.goto("/pt/civis");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/pt\/civis$/);
  await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute("href", /\/es\/civiles$/);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/civilians$/);
  await expect(page.locator('link[rel="alternate"][hreflang="pt-BR"]')).toHaveAttribute("href", /\/pt\/civis$/);
});

test("the language dropdown keeps the current page", async ({ page, context }) => {
  await page.goto("/es/civiles");
  const trigger = page.getByRole("button", { name: "Idioma (ES)" });
  const menu = page.getByRole("menu");
  // Si el clic llega antes de que React hidrate el botón, el menú no se abre: se reintenta hasta que abra.
  await expect(async () => {
    if (!(await menu.isVisible())) await trigger.click();
    await expect(menu).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(menu.getByRole("menuitem")).toHaveCount(LOCALE_COUNT);
  const spanish = menu.getByRole("menuitem", { name: "Español" });
  await expect(spanish).toHaveAttribute("aria-current", "page");
  await expect(spanish).toHaveAttribute("lang", "es");
  await expect(menu.getByRole("menuitem", { name: "Português" })).toHaveAttribute("hreflang", "pt-BR");

  await menu.getByRole("menuitem", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/civilians$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "Townsfolk" })).toBeVisible();

  // Con teclado: Enter abre, flechas recorren, Enter sigue el link.
  const englishTrigger = page.getByRole("button", { name: "Language (EN)" });
  await englishTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(englishTrigger).toBeFocused();

  await page.keyboard.press("Enter");
  const portuguese = page.getByRole("menu").getByRole("menuitem", { name: "Português" });
  await expect(page.getByRole("menu")).toBeVisible();
  for (let i = 0; i < LOCALE_COUNT && !(await portuguese.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("ArrowDown");
  }
  await expect(portuguese).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pt\/civis$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1, name: "Civis" })).toBeVisible();

  // El idioma elegido queda en la cookie: la raíz ahora lleva al portugués.
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === "NEXT_LOCALE")?.value).toBe("pt");
  await page.goto("/");
  await expect(page).toHaveURL(/\/pt$/);
});

test("translated tome routes are served from the canonical folder", async ({ page }) => {
  await page.goto("/es/forja");
  await expect(page.getByRole("heading", { level: 1, name: "Forja" })).toBeVisible();
  await page.goto("/en/bestiary");
  await expect(page.getByRole("heading", { level: 1, name: "Bestiary" })).toBeVisible();
  await page.goto("/pt/herbario");
  await expect(page.getByRole("heading", { level: 1, name: "Herbário" })).toBeVisible();
});
