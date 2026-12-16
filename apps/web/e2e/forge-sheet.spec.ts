import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// La Forja en la hoja (docs/specs/forge.md, «Hoja» y criterio de aceptación 4): el Equipo, la tabla de armas y la
// armadura, guardados por id. Sin API levantada, se saltea.
//
// El seed de `dev` puede estar solo en inglés (las traducciones entran después con el mismo id): los nombres se leen
// de la API en el idioma de la página, así el test anda con «Rope» y con «Cuerda».
const SAVED = { timeout: 20_000 };

/** Ids fijos de la SRD (`apps/api/scripts/srd/forge_equipment.tsv`). */
const ROPE = 5054;
const GREATSWORD = 1019;
const CHAIN_MAIL = 2010;

async function apiUp(request: APIRequestContext) {
  return request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
}

/** El nombre de un objeto de la SRD de la Forja en español, como lo muestra la hoja. */
async function forgeName(request: APIRequestContext, id: number): Promise<string> {
  const res = await request.get(`${API_URL}/forja/${id}?locale=es`);
  expect(res.ok(), `GET /forja/${id}`).toBe(true);
  return ((await res.json()) as { name: string }).name;
}

/** Con `next dev`, un clic antes de que React hidrate no hace nada: se reintenta hasta que aparece. */
async function open(trigger: Locator, dialog: Locator) {
  await expect(async () => {
    await trigger.click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass(SAVED);
}

/** Escribe en el buscador del panel hasta que aparece `option` (la primera búsqueda compila la Server Action). */
async function search(panel: Locator, label: string, text: string, option: Locator) {
  await expect(async () => {
    await panel.getByRole("combobox", { name: label }).fill(text);
    await expect(option).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * El resultado de la SRD que se llama `name`, en la sección `section` (el detalle que muestra la lista): así «Rope» no
 * encuentra también «Rope of Climbing».
 */
const hit = (panel: Locator, name: string, section: string) =>
  panel.getByRole("option", { name: new RegExp(`^${escape(name)} ${escape(section)} · SRD$`) });

/** La página 1 de la hoja (cabecera, CA, armas) y la 2 (equipo). «Agregar arma de la forja» está en la 1 y «Agregar de la forja» en la 2. */
const sheetPage = (page: Page, n: 1 | 2) => page.locator(".sheet-page").nth(n - 1);

/** Guerrero 1 con Fuerza 16: competente con las armas marciales, +2 de competencia y +3 de Fuerza. */
async function fighter(page: Page) {
  await page.locator('[name="class"]').click();
  const classes = page.getByRole("dialog", { name: "Clases del personaje" });
  await classes.getByRole("combobox", { name: "Clase", exact: true }).fill("Guerrero");
  await classes.getByRole("spinbutton", { name: "Nivel" }).fill("1");
  await classes.getByRole("button", { name: "Listo" }).click();
  await expect(page.locator('[name="class"]')).toHaveValue("Guerrero");
  await expect(page.locator('[name="level"]')).toHaveValue("1");
  await page.locator('[name="str.score"]').fill("16");
}

/**
 * El payload guardado del personaje abierto en `page`, leído de la API con el JWT de la sesión (como
 * characters-save.spec.ts): así se ve que va por id.
 */
async function savedPayload(page: Page): Promise<Record<string, unknown>> {
  const id = new URL(page.url()).pathname.split("/").pop()!;
  const { token } = (await (await page.request.get("/api/auth/token")).json()) as { token: string };
  const res = await page.request.get(`${API_URL}/personajes/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  expect(res.ok(), `GET /personajes/${id}`).toBe(true);
  return ((await res.json()) as { payload: Record<string, unknown> }).payload;
}

/** Guarda la hoja con `name` y la vuelve a abrir desde la biblioteca. Devuelve la URL del personaje. */
async function saveAndReopen(page: Page, name: string): Promise<string> {
  await page.locator('[name="name"]').fill(name);
  await page.getByRole("button", { name: "Guardar", exact: true }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible(SAVED);
  await page.getByRole("link", { name: "Ver en tu biblioteca" }).click();
  await page.getByRole("listitem").filter({ hasText: name }).getByRole("link", { name: "Abrir" }).click();
  await expect(page.locator('[name="name"]')).toHaveValue(name, SAVED);
  return page.url();
}

test.describe("the forge in the character sheet", () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await apiUp(request)), `La API no responde en ${API_URL}`);
  });

  test("equipment, a weapon with its attack and armor that moves the AC survive saving and sharing", async ({
    page,
    request,
    browser,
  }) => {
    test.slow();
    const [rope, greatsword, chainMail] = await Promise.all([
      forgeName(request, ROPE),
      forgeName(request, GREATSWORD),
      forgeName(request, CHAIN_MAIL),
    ]);

    await page.goto("/es/personajes");
    await expect(page.locator(".sheet-page")).toHaveCount(2);
    await fighter(page);

    // Equipo: «Agregar de la forja», al lado de «Agregar del herbolario».
    const equipment = page.locator('[name="equipment"]');
    await equipment.fill("Antorcha");
    const gearPanel = page.getByRole("dialog", { name: "Agregar de la forja" });
    await open(sheetPage(page, 2).getByRole("button", { name: "Agregar de la forja" }), gearPanel);
    const ropeOption = hit(gearPanel, rope, "Equipo de aventurero");
    await search(gearPanel, "Buscar en la forja", rope, ropeOption);
    await ropeOption.click();
    await expect(equipment).toHaveValue(`Antorcha, ${rope}`);

    // Armas: busca solo armas y llena la primera fila con el ataque calculado.
    const weaponPanel = page.getByRole("dialog", { name: "Agregar arma de la forja" });
    await open(sheetPage(page, 1).getByRole("button", { name: "Agregar arma de la forja" }), weaponPanel);
    const swordOption = hit(weaponPanel, greatsword, "Cuerpo a cuerpo marciales");
    await search(weaponPanel, "Buscar arma", greatsword, swordOption);
    await swordOption.click();
    const row = (column: string) => page.locator(`[name="weapons_and_cantrips.1.${column}"]`);
    await expect(row("name")).toHaveValue(greatsword);
    await expect(row("attack_bonus_dc")).toHaveValue("+5", SAVED);
    await expect(row("damage_type")).toHaveValue("2d6+3 cortante");
    await expect(row("notes")).toHaveValue("pesada, a dos manos");

    // Armadura: una pesada no suma Destreza (CA 16); el escudo suma 2.
    const ac = page.locator('[name="ac"]');
    const armorPanel = page.getByRole("dialog", { name: "Armadura de la forja" });
    await open(page.getByRole("button", { name: "Armadura: sin armadura" }), armorPanel);
    const mailOption = hit(armorPanel, chainMail, "Armaduras pesadas");
    await search(armorPanel, "Buscar armadura", chainMail, mailOption);
    await mailOption.click();
    await expect(page.getByRole("button", { name: `Armadura: ${chainMail}` })).toBeVisible();
    await expect(ac).toHaveValue("16", SAVED);
    await page.getByRole("checkbox", { name: "Escudo", exact: true }).check();
    await expect(ac).toHaveValue("18", SAVED);

    // Guardar y volver a abrir: todo sigue ahí, calculado con el catálogo que trae el personaje.
    const character = `E2E Forja ${Date.now()}`;
    await saveAndReopen(page, character);
    await expect(equipment).toHaveValue(`Antorcha, ${rope}`);
    await expect(row("name")).toHaveValue(greatsword);
    await expect(row("attack_bonus_dc")).toHaveValue("+5");
    await expect(row("damage_type")).toHaveValue("2d6+3 cortante");
    await expect(page.getByRole("button", { name: `Armadura: ${chainMail}` })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Escudo", exact: true })).toBeChecked();
    await expect(ac).toHaveValue("18");
    // Se guardó por id, cada uno con su tipo.
    expect(await savedPayload(page)).toMatchObject({
      gear: ["Antorcha", { forge: ROPE }],
      weapons: [{ forge: GREATSWORD }],
      armor: { forge: CHAIN_MAIL },
      shield: true,
    });

    // El link compartido, sin sesión: la misma hoja en solo lectura, con la armadura por su nombre y sin buscadores.
    await page.goto("/es/biblioteca");
    const item = page.getByRole("listitem").filter({ hasText: character });
    await item.getByRole("button", { name: "Compartir", exact: true }).click();
    const link = item.getByLabel("Link para compartir");
    await expect(link).toHaveValue(/\/es\/compartido\/[\w-]{20,}$/, SAVED);
    const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const guestPage = await guest.newPage();
    await guestPage.goto(await link.inputValue());
    await expect(guestPage.locator('[name="equipment"]')).toHaveValue(`Antorcha, ${rope}`, SAVED);
    await expect(guestPage.locator('[name="weapons_and_cantrips.1.name"]')).toHaveValue(greatsword);
    await expect(guestPage.locator('[name="weapons_and_cantrips.1.attack_bonus_dc"]')).toHaveValue("+5");
    await expect(guestPage.getByTitle(`Armadura: ${chainMail}`)).toBeVisible();
    await expect(guestPage.locator('[name="ac"]')).toHaveValue("18");
    await expect(guestPage.getByRole("button", { name: /Agregar (arma )?de la forja|^Armadura/ })).toHaveCount(0);
    await guest.close();
  });

  test("own forge cards created from the sheet survive being deleted: text in the equipment, a custom weapon in the table", async ({
    page,
  }) => {
    test.slow();
    const stamp = Date.now();
    const axe = `E2E Hacha ${stamp}`;
    const anvil = `E2E Yunque ${stamp}`;

    await page.goto("/es/personajes");
    await expect(page.locator(".sheet-page")).toHaveCount(2);
    await fighter(page);

    // «+ Crear arma» desde la tabla: el formulario arranca como arma.
    const weaponPanel = page.getByRole("dialog", { name: "Agregar arma de la forja" });
    await open(sheetPage(page, 1).getByRole("button", { name: "Agregar arma de la forja" }), weaponPanel);
    const createAxe = weaponPanel.getByRole("option", { name: `+ Crear arma «${axe}»` });
    await search(weaponPanel, "Buscar arma", axe, createAxe);
    await createAxe.click();
    const editor = page.getByRole("dialog", { name: "Nuevo objeto" });
    await expect(editor).toBeVisible();
    await expect(editor.getByLabel("Categoría", { exact: true })).toHaveValue("weapon");
    await editor.getByLabel("Sección", { exact: true }).selectOption("martial_melee");
    await editor.getByLabel("Daño", { exact: true }).fill("1d8");
    await editor.getByLabel("Tipo de daño", { exact: true }).selectOption("slashing");
    await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(editor).toBeHidden(SAVED);
    const row = (column: string) => page.locator(`[name="weapons_and_cantrips.1.${column}"]`);
    await expect(row("name")).toHaveValue(axe);
    await expect(row("attack_bonus_dc")).toHaveValue("+5", SAVED);
    await expect(row("damage_type")).toHaveValue("1d8+3 cortante");

    // «+ Crear» desde el Equipo: el formulario arranca como objeto no mágico.
    const equipment = page.locator('[name="equipment"]');
    await equipment.fill("Antorcha");
    const gearPanel = page.getByRole("dialog", { name: "Agregar de la forja" });
    await open(sheetPage(page, 2).getByRole("button", { name: "Agregar de la forja" }), gearPanel);
    const createAnvil = gearPanel.getByRole("option", { name: new RegExp(`^\\+ Crear .*${escape(anvil)}`) });
    await search(gearPanel, "Buscar en la forja", anvil, createAnvil);
    await createAnvil.click();
    await expect(editor).toBeVisible();
    await expect(editor.getByLabel("Categoría", { exact: true })).toHaveValue("gear");
    await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(editor).toBeHidden(SAVED);
    await expect(equipment).toHaveValue(`Antorcha, ${anvil}`);

    const characterUrl = await saveAndReopen(page, `E2E Forja propia ${stamp}`);
    await expect(row("name")).toHaveValue(axe);
    await expect(equipment).toHaveValue(`Antorcha, ${anvil}`);
    const before = await savedPayload(page);
    expect(before.gear).toEqual(["Antorcha", { forge: expect.any(Number) }]);
    expect(before.weapons).toEqual([{ forge: expect.any(Number) }]);

    // Borrar las dos tarjetas desde la biblioteca.
    for (const card of [axe, anvil]) {
      await page.goto("/es/biblioteca");
      const item = page.getByRole("listitem").filter({ hasText: card });
      await expect(item).toHaveCount(1, SAVED);
      await item.getByRole("button", { name: "Eliminar" }).click();
      await item.getByRole("button", { name: "Sí, eliminar" }).click();
      await expect(page.getByRole("listitem").filter({ hasText: card })).toHaveCount(0, SAVED);
    }

    // El personaje se queda con el nombre en el equipo y con un arma propia que sigue teniendo ataque.
    await page.goto(characterUrl);
    await expect(equipment).toHaveValue(`Antorcha, ${anvil}`, SAVED);
    await expect(row("name")).toHaveValue(axe);
    await expect(row("attack_bonus_dc")).toHaveValue("+5");
    await expect(row("damage_type")).toHaveValue("1d8+3 cortante");
    expect(await savedPayload(page)).toMatchObject({
      gear: ["Antorcha", anvil],
      weapons: [{ name: axe, dice: "1d8", dmg: "slashing" }],
    });
  });
});
