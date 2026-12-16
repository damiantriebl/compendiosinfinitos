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
  await page.getByRole("button", { name: "Guardar" }).first().click();
  // La página tiene dos estados (el resumen del personaje y el de guardar): se busca el que dice que guardó.
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible(SAVED);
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
  // Arcana es el buscador: el conjuro nuevo aparece en su nivel, marcado como propio.
  const card = page.getByRole("region", { name: "Nivel 2" }).getByRole("listitem").filter({ hasText: name });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Tuyo");
  await expect(card).toContainText("Evocación");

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

  // Editar en Arcana (desde la tarjeta abierta) cambia el personaje.
  await page.goto(`/es/arcana?origen=mios&q=${encodeURIComponent(name)}`);
  const viewer = page.getByRole("dialog", { name });
  await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), viewer);
  const editor = page.getByRole("dialog", { name: "Editar conjuro" });
  await open(viewer.getByRole("button", { name: "Editar" }), editor);
  await editor.getByLabel("Alcance", { exact: true }).fill("36 m");
  await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(editor).toBeHidden(SAVED);
  await page.goto(characterUrl);
  await expect(page.locator('[name="cantrips_and_spells.1.range"]')).toHaveValue("36 m");

  // Borrar la tarjeta: el personaje se queda con una copia.
  await page.goto(`/es/arcana?origen=mios&q=${encodeURIComponent(name)}`);
  await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), viewer);
  await viewer.getByRole("button", { name: "Eliminar" }).click();
  await viewer.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(viewer).toBeHidden(SAVED);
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

test("an SRD feat with several paragraphs lands on a single line of the sheet", async ({ page }) => {
  // La hoja guarda una dote por línea: un párrafo de más se volvería otra dote al guardar.
  await page.goto("/en/characters");
  const panel = page.getByRole("dialog", { name: "Add feat" });
  await open(page.getByRole("button", { name: "Add feat" }), panel);
  const alert = panel.getByRole("option", { name: /^Alert/ });
  await search(panel.getByRole("combobox", { name: "Search feats" }), "alert", alert);
  await alert.click();
  const feats = page.locator('[name="feats"]');
  await expect(feats).toHaveValue(/^Alert: You gain the following benefits\. Initiative Proficiency\. /, SAVED);
  expect(await feats.inputValue()).not.toContain("\n");
});

test("feats live in their own tome, and an old Arcana link to a feat lands there", async ({ page }) => {
  await page.goto("/es/arcana");
  await expect(page.getByRole("button", { name: "Nueva dote" })).toHaveCount(0);

  await page.goto("/es/dotes");
  await expect(page.getByRole("heading", { level: 1, name: "Dotes" })).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Nueva dote" });
  await open(page.getByRole("button", { name: "Nueva dote" }), dialog);
  await dialog.getByRole("button", { name: "Cancelar" }).click();

  await page.goto("/es/arcana?ver=feat-1");
  await expect(page).toHaveURL(/\/es\/dotes\?ver=feat-1$/);
  // Y al revés: un conjuro pedido en Dotes se abre en Arcana.
  await page.goto("/es/dotes?ver=spell-1");
  await expect(page).toHaveURL(/\/es\/arcana\?ver=spell-1$/);
});

test("without a session Arcana lists the SRD, creating asks to sign in, and the sheet search still works", async ({ browser }) => {
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await guest.newPage();
  await page.goto("/es/arcana");
  await expect(page.getByRole("heading", { level: 1, name: "Arcana" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Descarga de fuego/ })).toBeVisible();
  // Sin sesión no hay estrella para marcar.
  await expect(page.getByRole("button", { name: /favorito/ })).toHaveCount(0);
  await open(
    page.getByRole("button", { name: "Nuevo conjuro" }),
    page.getByRole("dialog", { name: "Iniciá sesión para crear tarjetas" }),
  );
  await page.keyboard.press("Escape");
  // «Mis favoritos» y «Míos» piden ingresar.
  await page.goto("/es/arcana?origen=favoritos");
  await expect(page.getByRole("link", { name: "Iniciar sesión" }).first()).toBeVisible();
  // Dotes, igual: la SRD sin sesión, y crear pide ingresar.
  await page.goto("/es/dotes");
  await expect(page.getByRole("button", { name: /^Alerta/ })).toBeVisible();
  await open(
    page.getByRole("button", { name: "Nueva dote" }),
    page.getByRole("dialog", { name: "Iniciá sesión para crear tarjetas" }),
  );
  await page.keyboard.press("Escape");

  // La búsqueda de la hoja es pública (solo la SRD); crear pide ingresar.
  await page.goto("/es/personajes");
  const spell = page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" });
  await search(spell, "bola de fuego", page.getByRole("option", { name: /^Bola de fuego(?! de)/ }));
  await page.getByRole("option", { name: "+ Crear conjuro «bola de fuego»" }).click();
  await expect(page.getByRole("dialog", { name: "Iniciá sesión para crear tarjetas" })).toBeVisible();
  await guest.close();
});

/* ------------------------------------------------------------ ver una tarjeta */

/** Escribe una tarjeta de conjuro en Arcana. */
async function writeSpellCard(page: Page, name: string) {
  await page.goto("/es/arcana");
  const dialog = page.getByRole("dialog", { name: "Nuevo conjuro" });
  await open(page.getByRole("button", { name: "Nuevo conjuro" }), dialog);
  await fillSpell(dialog, name);
  await dialog.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(dialog).toBeHidden(SAVED);
}

test("«Ver» on a sheet row opens the whole spell; typing another name hides it", async ({ page }) => {
  await page.goto("/es/personajes");
  const spell = page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" });
  const fireball = page.getByRole("option", { name: /^Bola de fuego(?! de)/ });
  await search(spell, "bola de fuego", fireball);
  await fireball.click();

  const view = page.getByRole("button", { name: "Ver «Bola de fuego»" });
  const card = page.getByRole("dialog", { name: "Bola de fuego" });
  await open(view, card);
  await expect(card).toContainText("Nivel 3 · Evocación");
  await expect(card).toContainText("8d6 de daño de fuego");
  await expect(card).toContainText("Hechicero");
  await expect(card).toContainText("SRD");
  // En la hoja se lee: la tarjeta se edita en Arcana.
  await expect(card.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  await spell.fill("Bola casera");
  await expect(view).toHaveCount(0);
});

test("a card opens to read from Arcana and from the library; «Editar» goes to the form", async ({ page }) => {
  test.slow();
  const name = `E2E Destello ${Date.now()}`;
  await writeSpellCard(page, name);

  const card = page.getByRole("dialog", { name });
  await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), card);
  await expect(card).toContainText("Nivel 2 · Evocación");
  await expect(card).toContainText("Un rayo de luz te sigue la mirada.");
  await expect(card).toContainText("Concentración, hasta 1 minuto");
  await expect(card).toContainText("Mago");
  await expect(card).toContainText("Mi tarjeta");
  await card.getByRole("button", { name: "Editar" }).click();
  const editor = page.getByRole("dialog", { name: "Editar conjuro" });
  await expect(editor.getByLabel("Alcance", { exact: true })).toHaveValue("18 m");
  await page.keyboard.press("Escape");
  await expect(editor).toBeHidden();

  // La biblioteca la abre en Arcana para leerla.
  await page.goto("/es/biblioteca");
  await page.getByRole("listitem").filter({ hasText: name }).getByRole("link", { name }).click();
  await expect(page).toHaveURL(/\/es\/arcana\?ver=spell-\d+$/);
  await expect(page.getByRole("dialog", { name })).toContainText("Un rayo de luz te sigue la mirada.", SAVED);
});

test("a shared sheet opens its owner's card for someone without a session", async ({ page, browser }) => {
  test.slow();
  const name = `E2E Velo ${Date.now()}`;
  await writeSpellCard(page, name);

  await page.goto("/es/personajes");
  const spell = page.getByRole("combobox", { name: "Conjuros, fila 1, Nombre" });
  const mine = page.getByRole("option", { name: new RegExp(`^${name}`) });
  await search(spell, name, mine);
  await mine.click();
  // La fila se llena cuando llega la tarjeta: guardar antes la dejaría como texto escrito a mano.
  await expect(page.locator('[name="cantrips_and_spells.1.level"]')).toHaveValue("2");
  const character = `E2E Compartido ${Date.now()}`;
  await saveCharacter(page, character);
  await page.getByRole("link", { name: "Ver en tu biblioteca" }).click();
  const item = page.getByRole("listitem").filter({ hasText: character });
  await item.getByRole("button", { name: "Compartir", exact: true }).click();
  const link = item.getByLabel("Link para compartir");
  await expect(link).toHaveValue(/\/es\/compartido\/[\w-]{20,}$/, SAVED);
  const url = await link.inputValue();

  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guestPage = await guest.newPage();
  await guestPage.goto(url);
  const card = guestPage.getByRole("dialog", { name });
  await open(guestPage.getByRole("button", { name: `Ver «${name}»` }), card);
  await expect(card).toContainText("Un rayo de luz te sigue la mirada.");
  // Quien mira no es el dueño: ni «Mi tarjeta» ni «Editar».
  await expect(card).not.toContainText("Mi tarjeta");
  await expect(card.getByRole("button", { name: "Editar" })).toHaveCount(0);
  await guest.close();
});
