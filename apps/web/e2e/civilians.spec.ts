import { expect, test } from "@playwright/test";

test("the home page opens the civilian generator", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Crear un civil" }).click();
  await expect(page).toHaveURL(/\/civiles\?generar/);
  await expect(page.getByRole("dialog", { name: "Nuevo civil" })).toBeVisible();
});

test("/hoja redirects to /civiles", async ({ page }) => {
  await page.goto("/hoja");
  await expect(page).toHaveURL(/\/civiles$/);
});

test("generating a civilian fills the sheet and closes the drawer", async ({ page }) => {
  await page.goto("/civiles");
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
