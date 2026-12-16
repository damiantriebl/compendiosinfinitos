import { expect, test, type Page } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Usa la API y la base de verdad (dev), con la sesión de auth.setup.ts. Sin API levantada, se saltea.
test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

async function createCharacter(page: Page, name: string) {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();
  await page.locator('[name="name"]').fill(name);
  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });
}

test("the header links to the library when signed in", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "Biblioteca" }).click();
  // Con `next dev`, la primera visita compila la página de destino: tarda más que los 5 s de siempre.
  await expect(page).toHaveURL(/\/es\/biblioteca$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Biblioteca" })).toBeVisible();
});

test("saved → library → open and edit → share → read-only link → unshare → delete", async ({ page, browser }) => {
  // Recorre más de diez páginas: con `next dev` compilando cada una la primera vez, no entra en los 30 s de siempre.
  test.slow();
  const name = `E2E Biblioteca ${Date.now()}`;
  await createCharacter(page, name);

  await page.getByRole("link", { name: "Ver en tu biblioteca" }).click();
  await expect(page).toHaveURL(/\/es\/biblioteca$/);
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toHaveCount(1);

  // Abrir: carga la hoja, y guardar reemplaza en vez de crear otro.
  await card.getByRole("link", { name: "Abrir" }).click();
  await expect(page).toHaveURL(/\/es\/personajes\/[0-9a-f-]{36}$/);
  await expect(page.locator('[name="name"]')).toHaveValue(name);
  await page.locator('[name="name"]').fill(`${name} bis`);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });
  await page.goto("/es/biblioteca");
  const edited = page.getByRole("listitem").filter({ hasText: name });
  await expect(edited).toHaveCount(1);
  await expect(edited.getByRole("heading")).toHaveText(`${name} bis`);

  // Compartir: aparece el link y la marca "Compartido".
  await edited.getByRole("button", { name: "Compartir", exact: true }).click();
  const link = edited.getByLabel("Link para compartir");
  await expect(link).toHaveValue(/\/es\/compartido\/[\w-]{20,}$/, { timeout: 20_000 });
  await expect(edited.getByText("Compartido", { exact: true })).toBeVisible();
  const url = await link.inputValue();

  // Sin sesión: se ve la hoja, pero no se edita.
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guestPage = await guest.newPage();
  await guestPage.goto(url);
  await expect(guestPage.getByRole("heading", { level: 1 })).toHaveText(`${name} bis`);
  await expect(guestPage.locator('[name="name"]')).toHaveAttribute("readonly", "");

  // Dejar de compartir: el link da 404.
  await edited.getByRole("button", { name: "Dejar de compartir" }).click();
  await expect(edited.getByText("Compartido", { exact: true })).toBeHidden({ timeout: 20_000 });
  const gone = await guestPage.goto(url);
  expect(gone?.status()).toBe(404);
  await guest.close();

  // Eliminar, con confirmación.
  await edited.getByRole("button", { name: "Eliminar" }).click();
  await edited.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toHaveCount(0, { timeout: 20_000 });
});

test("the library asks to sign in without a session", async ({ browser }) => {
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await guest.newPage();
  await page.goto("/es/biblioteca");
  await expect(page).toHaveURL(/\/es\/ingresar$/);
  await guest.close();
});
