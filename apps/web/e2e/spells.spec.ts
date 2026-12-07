import { expect, test } from "@playwright/test";
import { starAndWait } from "./stars";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Arcana, el buscador de conjuros (`/conjuros` redirige ahí): el catálogo de la API. Sin API levantada, se saltea.
test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

test("lista los conjuros por nivel, filtra y abre uno", async ({ page }) => {
  await page.goto("/es/conjuros");
  await expect(page).toHaveURL(/\/es\/arcana$/);
  await expect(page.getByRole("heading", { name: "Trucos" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Descarga de fuego/ })).toBeVisible();

  // El formulario es GET: el filtro queda en la URL.
  await page.getByLabel("Buscar por nombre").fill("descarga");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/q=descarga/);
  await expect(page.getByRole("button", { name: /^Luz/ })).toHaveCount(0);

  // Se reintenta el clic hasta que React hidrata.
  const dialog = page.getByRole("dialog");
  await expect(async () => {
    await page.getByRole("button", { name: /^Descarga de fuego/ }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(dialog.getByRole("heading", { name: "Descarga de fuego" })).toBeVisible();
});

test("la misma página en inglés", async ({ page }) => {
  await page.goto("/en/spells");
  await expect(page).toHaveURL(/\/en\/arcana$/);
  await expect(page.getByRole("heading", { name: "Cantrips" })).toBeVisible();
});

test("filtra por origen y clase", async ({ page }) => {
  await page.goto("/es/arcana");
  await page.getByLabel("Origen").selectOption("srd");
  await page.getByLabel("Clase").selectOption("warlock");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/origen=srd/);
  await expect(page).toHaveURL(/clase=warlock/);
  await expect(page.getByRole("button", { name: /^Descarga sobrenatural/ })).toBeVisible();
  // Un conjuro que el brujo no tiene en su lista.
  await expect(page.getByRole("button", { name: /^Curar heridas/ })).toHaveCount(0);
});

test("la estrella guarda un favorito y el filtro lo muestra", async ({ page }) => {
  await page.goto("/es/arcana?q=orientacion");
  await starAndWait(page, page.getByRole("button", { name: /Orientación.*favorito/ }));

  await page.goto("/es/arcana?origen=favoritos&q=orientacion");
  await expect(page.getByRole("button", { name: /^Orientación/ })).toBeVisible();
  await page.getByRole("button", { name: "Quitar «Orientación» de favoritos" }).click();
  await expect(page.getByRole("button", { name: /^Orientación/ })).toHaveCount(0, { timeout: 10_000 });
});
