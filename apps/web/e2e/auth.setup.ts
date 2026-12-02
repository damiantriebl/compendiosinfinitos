import { expect, test as setup } from "@playwright/test";

/**
 * Crea una cuenta nueva en el Neon Auth de la web (en local, el del branch `dev`) y guarda la sesión para los demás
 * tests (`storageState` en playwright.config.ts). Generar y guardar personajes piden sesión.
 */
setup("crea una cuenta de prueba e inicia sesión", async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto("/es/ingresar");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(`e2e-${crypto.randomUUID()}`);
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/es$/, { timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Mi cuenta" })).toBeVisible();
  // Solo la sesión: la cookie de idioma que dejó la visita a /es le ganaría a Accept-Language en los tests de i18n.
  await page.context().clearCookies({ name: "NEXT_LOCALE" });
  await page.context().storageState({ path: "e2e/.auth/user.json" });
});
