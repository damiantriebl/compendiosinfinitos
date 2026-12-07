import { expect, test } from "@playwright/test";
import { starAndWait } from "./stars";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Dotes, el buscador de dotes: el mismo que Arcana, con la categoría en lugar de clase y nivel. Sin API levantada, se
// saltea.
test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

test("lista las dotes por categoría, filtra y abre una con el texto de la SRD", async ({ page }) => {
  await page.goto("/es/dotes");
  await expect(page.getByRole("heading", { name: "Origen", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Don épico", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Alerta/ })).toBeVisible();

  // El formulario es GET: el filtro queda en la URL.
  await page.getByLabel("Buscar por nombre").fill("agarr");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/q=agarr/);
  await expect(page.getByRole("button", { name: /^Alerta/ })).toHaveCount(0);

  // Se reintenta el clic hasta que React hidrata.
  const dialog = page.getByRole("dialog");
  await expect(async () => {
    await page.getByRole("button", { name: /^Agarrador/ }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(dialog.getByRole("heading", { name: "Agarrador" })).toBeVisible();
  await expect(dialog).toContainText("Dote · General");
  await expect(dialog).toContainText("SRD");
});

test("la misma página en inglés trae el texto completo, un párrafo por beneficio", async ({ page }) => {
  await page.goto("/en/feats?ver=feat-1");
  await expect(page.getByRole("heading", { name: "Origin", exact: true })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Alert" });
  await expect(dialog).toContainText("Initiative Swap. Immediately after you roll Initiative");
});

test("filtra por fuente y categoría", async ({ page }) => {
  await page.goto("/es/dotes");
  await page.getByLabel("Fuente").selectOption("srd");
  await page.getByLabel("Categoría").selectOption("epic_boon");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/origen=srd/);
  await expect(page).toHaveURL(/categoria=epic_boon/);
  await expect(page.getByRole("button", { name: /^Don del destino/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Alerta/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Origen", exact: true })).toHaveCount(0);
});

test("la estrella guarda una dote favorita y el filtro la muestra", async ({ page }) => {
  await page.goto("/es/dotes?q=habilidoso");
  await starAndWait(page, page.getByRole("button", { name: /Habilidoso.*favorita/ }));

  await page.goto("/es/dotes?origen=favoritos&q=habilidoso");
  await expect(page.getByRole("button", { name: /^Habilidoso/ })).toBeVisible();
  await page.getByRole("button", { name: "Quitar «Habilidoso» de favoritas" }).click();
  await expect(page.getByRole("button", { name: /^Habilidoso/ })).toHaveCount(0, { timeout: 10_000 });
});
