import { expect, test } from "@playwright/test";

test("the home page opens the civilian generator", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "Crear un civil" }).click();
  await expect(page).toHaveURL(/\/es\/civiles\?generar/);
  await expect(page.getByRole("dialog", { name: "Nuevo civil" })).toBeVisible();
});

test("/es/hoja redirects to /es/civiles", async ({ page }) => {
  await page.goto("/es/hoja");
  await expect(page).toHaveURL(/\/es\/civiles$/);
});

test("generating a civilian fills the sheet and closes the drawer", async ({ page }) => {
  await page.goto("/es/civiles");
  await page.getByRole("button", { name: "Generar con IA" }).first().click();

  const drawer = page.getByRole("dialog", { name: "Nuevo civil" });
  await drawer.getByLabel("Descripción").fill("Herrera tuerta de un pueblo minero.");
  // Las opciones envían el id en inglés y muestran el label en español.
  await drawer.getByLabel("Especie").selectOption({ label: "Enano" });
  await drawer.getByLabel("Oficio").selectOption({ label: "Herrería" });
  await expect(drawer.getByLabel("Especie")).toHaveValue("dwarf");
  await expect(drawer.getByLabel("Oficio")).toHaveValue("blacksmith");
  await drawer.getByRole("button", { name: "Generar civil" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="species"]').first()).toHaveValue("Enano");
  await expect(page.locator('[name="background"]')).toHaveValue("Artesano");
  await expect(page.locator('[name="name"]')).not.toHaveValue("");
  await expect(page.locator('[name="backstory_personality"]')).toHaveValue(/Herrera tuerta/);
  // Herrería da competencia en Atletismo.
  await expect(page.getByRole("checkbox", { name: /Atletismo/ })).toBeChecked();

  await page.getByRole("button", { name: "Hoja en blanco" }).click();
  await expect(page.locator('[name="name"]')).toHaveValue("");
});

test("generating a civilian in English fills the sheet in English", async ({ page }) => {
  await page.goto("/en/civilians?generate");

  const drawer = page.getByRole("dialog", { name: "New townsperson" });
  await expect(drawer).toBeVisible();
  await drawer.getByLabel("Species").selectOption({ label: "Dwarf" });
  await drawer.getByLabel("Trade").selectOption({ label: "Blacksmith" });
  await expect(drawer.getByLabel("Species")).toHaveValue("dwarf");
  await drawer.getByRole("button", { name: "Generate townsperson" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="species"]').first()).toHaveValue("Dwarf");
  await expect(page.locator('[name="background"]')).toHaveValue("Artisan");
  await expect(page.locator('[name="equipment"]')).toHaveValue(/Leather apron/);
  await expect(page.getByRole("checkbox", { name: /Athletics/ })).toBeChecked();
});
