import { expect, test } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Guarda de verdad en la base que use la API (dev). Sin API levantada, se saltea.
test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

test("generate → save creates the character, saving again replaces it", async ({ page }) => {
  const name = `E2E ${Date.now()}`;
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Descripción").fill("Guerrera veterana de la guardia del puerto.");
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();

  await page.locator('[name="name"]').fill(name);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Guardado en el compendio.", { timeout: 20_000 });

  // Segundo guardado: mismo personaje (PUT), no uno nuevo.
  await page.locator('[name="name"]').fill(`${name} bis`);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("button", { name: "Guardar" })).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByRole("status")).toHaveText("Guardado en el compendio.");

  const res = await page.request.get(`${API_URL}/personajes?name=${encodeURIComponent(name)}`);
  const found = (await res.json()) as { name: string }[];
  expect(found.map((c) => c.name)).toEqual([`${name} bis`]);
});
