import { expect, test } from "@playwright/test";

// El Bestiario: una criatura por página, con la ficha calculada por `@repo/rules`.

test("the bestiary opens on its first creature, one per page", async ({ page }) => {
  await page.goto("/es/bestiario");
  await expect(page.getByRole("heading", { level: 1, name: "Bestiario" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Farolera" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(1);

  // Los números derivados salen del motor de reglas: PG de los dados de golpe, CD de 8 + competencia + Carisma.
  const block = page.getByRole("region", { name: "Ficha de Farolera" });
  await expect(block).toContainText("PG 27 (6d8)");
  await expect(block).toContainText("Tirada de salvación de Sabiduría: CD 13, una criatura a 18 m o menos.");
});

test("the pager and the index lead to the next creature, on its translated URL", async ({ page }) => {
  await page.goto("/es/bestiario");
  await page.getByRole("link", { name: "Página siguiente: Cenizo" }).click();
  await expect(page).toHaveURL(/\/es\/bestiario\/cenizo$/);
  await expect(page.getByRole("heading", { level: 2, name: "Cenizo" })).toBeVisible();

  const index = page.getByRole("navigation", { name: "Criaturas del bestiario" });
  await expect(index.getByRole("link", { name: /Cenizo/ })).toHaveAttribute("aria-current", "page");
  await expect(index.getByRole("link", { name: /Farolera/ })).not.toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Página anterior: Farolera" })).toHaveAttribute("href", "/es/bestiario");
});

test("creature routes: the canonical one redirects, English is in feet, an unknown creature is a 404", async ({ page }) => {
  await page.goto("/es/bestiary/ashwalker");
  await expect(page).toHaveURL(/\/es\/bestiario\/cenizo$/);

  await page.goto("/en/bestiary/ashwalker");
  await expect(page.getByRole("region", { name: "Ashwalker stat block" })).toContainText("Speed 40 ft., Burrow 20 ft.");

  // La primera criatura es la portada del tomo: no tiene página propia debajo.
  const missing = await page.goto("/es/bestiario/farolera");
  expect(missing?.status()).toBe(404);
});
