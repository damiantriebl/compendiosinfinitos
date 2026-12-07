import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Marca la estrella de una tarjeta y espera a que la Server Action (`setFavorite`) responda. La estrella cambia al
 * instante, antes de que la API la guarde: si el test navega enseguida, el `GET` de «Mis favoritos» puede llegar antes
 * que el `PUT …/favorito`. Con `next dev`, un clic antes de hidratar no hace nada: se reintenta.
 */
export async function starAndWait(page: Page, star: Locator) {
  await expect(async () => {
    if ((await star.getAttribute("aria-pressed")) === "true") return;
    const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.request().headers()["next-action"] !== undefined, {
      timeout: 5_000,
    });
    await star.click();
    await saved;
    await expect(star).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
}
