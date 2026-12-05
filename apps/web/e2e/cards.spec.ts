import { expect, test, type Locator, type Page } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Tarjetas de conjuros y dotes (docs/specs/user-cards.md). Usa la API y la base de verdad, con la sesión de
// auth.setup.ts. Sin API levantada, se saltea.
test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

const SAVED = { timeout: 20_000 };

async function fillSpell(dialog: Locator, name?: string) {
  if (name) await dialog.getByLabel("Nombre", { exact: true }).fill(name);
  await dialog.getByLabel("Nivel", { exact: true }).selectOption({ label: "Nivel 2" });
  await dialog.getByLabel("Escuela", { exact: true }).selectOption({ label: "Evocación" });
  await dialog.getByLabel("Tiempo de lanzamiento", { exact: true }).fill("1 acción");
  await dialog.getByLabel("Alcance", { exact: true }).fill("18 m");
  await dialog.getByLabel("Duración", { exact: true }).fill("Concentración, hasta 1 minuto");
  await dialog.getByRole("checkbox", { name: "Verbal (V)" }).check();
  await dialog.getByRole("checkbox", { name: "Concentración" }).check();
  await dialog.getByLabel("Descripción", { exact: true }).fill("Un rayo de luz te sigue la mirada.");
  await dialog.getByRole("button", { name: "Mago" }).click();
}

/**
 * Abre un modal o panel. Con `next dev`, un clic antes de que React hidrate la página no hace nada: se reintenta hasta
 * que aparece.
 */
async function open(trigger: Locator, dialog: Locator) {
  await expect(async () => {
    await trigger.click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass(SAVED);
}

/** Escribe en un buscador hasta que aparece `option` (mismo motivo: lo escrito antes de hidratar no busca). */
async function search(input: Locator, text: string, option: Locator) {
  await expect(async () => {
    await input.fill(text);
    await expect(option).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
}

async function saveCharacter(page: Page, name: string) {
  await page.locator('[name="name"]').fill(name);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Guardado en el compendio.", SAVED);
}

test("a card written in Arcana is found in the sheet, listed in the library and survives being deleted", async ({ page }) => {
  // Recorre nueve páginas: con `next dev` compilando y varios workers no entra en los 30 s de siempre.
  test.slow();
  const name = `E2E Rayo ${Date.now()}`;

  // Arcana: el modal es la tarjeta misma.
  await page.goto("/es/arcana");
  await expect(page.getByRole("heading", { level: 1, name: "Arcana" })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Nuevo conjuro" });
  await open(page.getByRole("button", { name: "Nuevo conjuro" }), dialog);
  await fillSpell(dialog, name);
  await dialog.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(dialog).toBeHidden(SAVED);
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Nivel 2 · Evocación");

  // La hoja: escribir busca, mis tarjetas primero; elegir llena la fila.
  await page.goto("/es/personajes");
  const spell = page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" });
  const mine = page.getByRole("option", { name: new RegExp(`^${name}`) });
  await search(spell, name, mine);
  await mine.click();
  await expect(spell).toHaveValue(name);
  await expect(page.locator('[name="cantrips_and_spells.1.level"]')).toHaveValue("2");
  await expect(page.locator('[name="cantrips_and_spells.1.range"]')).toHaveValue("18 m");
  await expect(page.locator('[name="cantrips_and_spells.1.notes"]')).toHaveValue("Concentración, hasta 1 minuto");

  // Guardar y volver a abrir: sigue apuntando a la tarjeta.
  const character = `E2E Tarjetas ${Date.now()}`;
  await saveCharacter(page, character);
  await page.getByRole("link", { name: "Ver en tu biblioteca" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toContainText("Conjuro");
  await page.getByRole("listitem").filter({ hasText: character }).getByRole("link", { name: "Abrir" }).click();
  await expect(page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" })).toHaveValue(name);
  const characterUrl = page.url();

  // Editar en Arcana cambia el personaje.
  await page.goto("/es/arcana");
  const editor = page.getByRole("dialog", { name: "Editar conjuro" });
  await open(page.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "Editar" }), editor);
  await editor.getByLabel("Alcance", { exact: true }).fill("36 m");
  await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(editor).toBeHidden(SAVED);
  await page.goto(characterUrl);
  await expect(page.locator('[name="cantrips_and_spells.1.range"]')).toHaveValue("36 m");

  // Borrar la tarjeta: el personaje se queda con una copia.
  await page.goto("/es/arcana");
  const listed = page.getByRole("listitem").filter({ hasText: name });
  await listed.getByRole("button", { name: "Eliminar" }).click();
  await listed.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toHaveCount(0, SAVED);
  await page.goto(characterUrl);
  await expect(page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" })).toHaveValue(name);
  await expect(page.locator('[name="cantrips_and_spells.1.range"]')).toHaveValue("36 m");
});

test("«+ Crear conjuro» opens the card with the typed name and fills the row", async ({ page }) => {
  const name = `E2E Chispa ${Date.now()}`;
  await page.goto("/es/personajes");
  const spell = page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" });
  const create = page.getByRole("option", { name: `+ Crear conjuro «${name}»` });
  await search(spell, name, create);
  await create.click();
  const dialog = page.getByRole("dialog", { name: "Nuevo conjuro" });
  await expect(dialog.getByLabel("Nombre", { exact: true })).toHaveValue(name);
  await fillSpell(dialog);
  await dialog.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(dialog).toBeHidden(SAVED);
  await expect(page.locator('[name="cantrips_and_spells.1.level"]')).toHaveValue("2");
  await expect(page.locator('[name="cantrips_and_spells.1.casting_time"]')).toHaveValue("1 acción");
});

test("«Agregar dote» creates a feat card and appends its line", async ({ page }) => {
  const name = `E2E Vigía ${Date.now()}`;
  await page.goto("/es/personajes");
  const panel = page.getByRole("dialog", { name: "Agregar dote" });
  await open(page.getByRole("button", { name: "Agregar dote" }), panel);
  const create = panel.getByRole("option", { name: `+ Crear dote «${name}»` });
  await search(panel.getByRole("combobox", { name: "Buscar dote" }), name, create);
  await create.click();
  const dialog = page.getByRole("dialog", { name: "Nueva dote" });
  await expect(dialog.getByLabel("Nombre", { exact: true })).toHaveValue(name);
  await dialog.getByLabel("Categoría", { exact: true }).selectOption({ label: "General" });
  await dialog.getByLabel("Descripción", { exact: true }).fill("No te sorprenden.");
  await dialog.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(dialog).toBeHidden(SAVED);
  await expect(page.locator('[name="feats"]')).toHaveValue(`${name}: No te sorprenden.`);
});

test("without a session Arcana invites to sign in and the sheet search still works", async ({ browser }) => {
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await guest.newPage();
  await page.goto("/es/arcana");
  await expect(page.getByRole("heading", { level: 1, name: "Arcana" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Iniciar sesión" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Nuevo conjuro" })).toHaveCount(0);

  // La búsqueda de la hoja es pública (solo la SRD); crear pide ingresar.
  await page.goto("/es/personajes");
  const spell = page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" });
  await search(spell, "bola de fuego", page.getByRole("option", { name: /^Bola de fuego/ }));
  await page.getByRole("option", { name: "+ Crear conjuro «bola de fuego»" }).click();
  await expect(page.getByRole("dialog", { name: "Iniciá sesión para crear tarjetas" })).toBeVisible();
  await guest.close();
});
