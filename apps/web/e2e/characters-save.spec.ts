import { expect, test } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Guarda de verdad en la base que use la API (dev), con la sesión de auth.setup.ts. Sin API levantada, se saltea.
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
  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });

  // Segundo guardado: mismo personaje (PUT), no uno nuevo.
  await page.locator('[name="name"]').fill(`${name} bis`);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("button", { name: "Guardar" })).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible();

  // La API pide el JWT de la sesión: se pide al proxy de Neon Auth con las cookies del navegador.
  const { token } = (await (await page.request.get("/api/auth/token")).json()) as { token: string };
  const res = await page.request.get(`${API_URL}/personajes?name=${encodeURIComponent(name)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const found = (await res.json()) as { name: string }[];
  expect(found.map((c) => c.name)).toEqual([`${name} bis`]);
});

test("generating over a saved character modifies it: it stays saved and saving replaces it", async ({ page }) => {
  const name = `E2E ${Date.now()} encima`;
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Descripción").fill("Brujo tiefling con pacto con un archihada.");
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();

  await page.locator('[name="name"]').fill(name);
  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });
  // Guardado: ya no invita a guardar para poder ilustrarlo.
  const invite = page.getByRole("region", { name: "Tu personaje puede tener retrato" });
  await expect(invite).toHaveCount(0);

  // Una modificación con IA sobre el personaje abierto: lo escrito en la hoja (el nombre) se conserva.
  await page.getByRole("button", { name: "Generar con IA" }).first().click();
  await drawer.getByLabel("Descripción").fill("Que además lleve un bastón de hielo.");
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="name"]')).toHaveValue(name);
  // Sigue siendo el personaje guardado: su retrato (o el botón para pedirlo) no se pierde.
  await expect(invite).toHaveCount(0);

  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByRole("button", { name: "Guardar" }).first()).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible();

  const { token } = (await (await page.request.get("/api/auth/token")).json()) as { token: string };
  const res = await page.request.get(`${API_URL}/personajes?name=${encodeURIComponent(name)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  // Uno solo: el segundo «Guardar» reemplazó al primero (PUT), no creó otro.
  expect(((await res.json()) as unknown[]).length).toBe(1);
});
