import { expect, test } from "@playwright/test";

// Sin la sesión que deja `auth.setup.ts`: lo que ve alguien que no ingresó.
test.use({ storageState: { cookies: [], origins: [] } });

test("without a session, the generator asks to sign in", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  // No muestra el formulario: generar daría 401 y se perdería lo elegido.
  await expect(drawer.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/es/ingresar");
  await expect(drawer.getByRole("button", { name: "Generar personaje" })).toHaveCount(0);
});

test("the header offers to sign in", async ({ page }) => {
  // En dev, un click antes de terminar de hidratar se pierde (pasa con cualquier link del header): se espera a que
  // la página quede quieta, incluida la consulta de sesión del botón de cuenta.
  await page.goto("/es", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Ingresar" }).click();
  // En dev, la primera visita compila la ruta: más margen que el default.
  await expect(page).toHaveURL(/\/es\/ingresar$/, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Crear cuenta" })).toBeVisible();
});

test("wrong password shows a translated error", async ({ page }) => {
  await page.goto("/en/sign-in");
  await page.getByLabel("Email").fill(`nobody-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  // Dentro de <main>: el anunciador de rutas de Next también tiene role="alert".
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Wrong email or password.");
});
