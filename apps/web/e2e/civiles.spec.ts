import { expect, test } from "@playwright/test";

test("la portada lleva al generador de civiles abierto", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Crear un civil" }).click();
  await expect(page).toHaveURL(/\/civiles\?generar/);
  await expect(page.getByRole("dialog", { name: "Nuevo civil" })).toBeVisible();
});

test("/hoja redirige a /civiles", async ({ page }) => {
  await page.goto("/hoja");
  await expect(page).toHaveURL(/\/civiles$/);
});

test("generar un civil completa la hoja y cierra el drawer", async ({ page }) => {
  await page.goto("/civiles");
  await page.getByRole("button", { name: "Generar con IA" }).first().click();

  const drawer = page.getByRole("dialog", { name: "Nuevo civil" });
  await drawer.getByLabel("Descripción").fill("Herrera tuerta de un pueblo minero.");
  await drawer.getByLabel("Especie").selectOption("Enano");
  await drawer.getByLabel("Oficio").selectOption("Herrería");
  await drawer.getByRole("button", { name: "Generar civil" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="especie"]').first()).toHaveValue("Enano");
  await expect(page.locator('[name="trasfondo"]')).toHaveValue("Artesano");
  await expect(page.locator('[name="nombre"]')).not.toHaveValue("");
  await expect(page.locator('[name="historia_personalidad"]')).toHaveValue(/Herrera tuerta/);
  // Herrería da competencia en Atletismo.
  await expect(page.getByRole("checkbox", { name: /Atletismo/ })).toBeChecked();

  await page.getByRole("button", { name: "Hoja en blanco" }).click();
  await expect(page.locator('[name="nombre"]')).toHaveValue("");
});
