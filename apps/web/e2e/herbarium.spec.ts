import { expect, test, type Locator } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// El Herbolario, la segunda pestaña de Arcana (docs/specs/herbarium.md). La redirección del tomo no necesita la API;
// el resto, sí: sin API levantada, se saltea.
const SAVED = { timeout: 20_000 };

async function apiUp(request: import("@playwright/test").APIRequestContext) {
  return request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
}

/** Con `next dev`, un clic antes de que React hidrate no hace nada: se reintenta hasta que aparece. */
async function open(trigger: Locator, dialog: Locator) {
  await expect(async () => {
    await trigger.click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass(SAVED);
}

test("the old tome route redirects to the Arcana tab, keeping the query", async ({ page }) => {
  await page.goto("/es/herbolario?q=ponz");
  await expect(page).toHaveURL(/\/es\/arcana\/herbolario\?q=ponz$/);
});

test.describe("with the API", () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await apiUp(request)), `La API no responde en ${API_URL}`);
  });

  test("the header selector switches between Spells and Herbarium and marks the current page", async ({ page }) => {
    await page.goto("/es/arcana");
    const nav = page.getByRole("navigation", { name: "Secciones de Arcana" });
    await expect(nav.getByRole("link", { name: /Conjuros/ })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: /Herbolario/ })).not.toHaveAttribute("aria-current", "page");

    await nav.getByRole("link", { name: /Herbolario/ }).click();
    await expect(page).toHaveURL(/\/es\/arcana\/herbolario$/);
    await expect(page.getByRole("heading", { level: 1, name: "Arcana" })).toBeVisible();
    await expect(nav.getByRole("link", { name: /Herbolario/ })).toHaveAttribute("aria-current", "page");
    // Las tres secciones de la SRD; hierbas, raíces y plasmas solo tienen tarjetas de usuarios.
    for (const section of ["Venenos", "Pociones", "Ungüentos"]) {
      await expect(page.getByRole("heading", { name: section, exact: true })).toBeVisible();
    }
  });

  test("filters by category and opens an SRD poison", async ({ page }) => {
    await page.goto("/es/arcana/herbolario");
    await page.getByLabel("Categoría").selectOption("poison");
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/categoria=poison/);
    await expect(page.getByRole("heading", { name: "Pociones", exact: true })).toHaveCount(0);

    const dialog = page.getByRole("dialog");
    await open(page.getByRole("button", { name: /^Ponzoña de serpiente/ }), dialog);
    await expect(dialog.getByRole("heading", { name: "Ponzoña de serpiente" })).toBeVisible();
    await expect(dialog).toContainText("Herbolario · Veneno de herida");
    await expect(dialog).toContainText("200 po");
    await expect(dialog).toContainText("SRD");
  });

  test("an entry with a comma in its name is refused before saving", async ({ page }) => {
    await page.goto("/es/arcana/herbolario");
    const dialog = page.getByRole("dialog", { name: "Nueva entrada" });
    await open(page.getByRole("button", { name: "Nueva entrada" }), dialog);
    await dialog.getByLabel("Nombre", { exact: true }).fill("Raíz de mandrágora, molida");
    await dialog.getByLabel("Descripción", { exact: true }).fill("Amarga.");
    await dialog.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(dialog.getByRole("alert")).toContainText("no puede tener comas");
  });

  test("an entry written in the herbarium goes into a character's equipment by id", async ({ page }) => {
    test.slow();
    const name = `E2E Mandrágora ${Date.now()}`;

    // Crear la entrada en el Herbolario.
    await page.goto("/es/arcana/herbolario");
    const editor = page.getByRole("dialog", { name: "Nueva entrada" });
    await open(page.getByRole("button", { name: "Nueva entrada" }), editor);
    await editor.getByLabel("Nombre", { exact: true }).fill(name);
    await editor.getByLabel("Categoría", { exact: true }).selectOption({ label: "Raíz" });
    await editor.getByLabel("Precio en po", { exact: true }).fill("25");
    await editor.getByLabel("Descripción", { exact: true }).fill("Grita al arrancarla.");
    await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(editor).toBeHidden(SAVED);
    const row = page.getByRole("region", { name: "Raíces" }).getByRole("listitem").filter({ hasText: name });
    await expect(row).toContainText("Tuya");

    // Agregarla al equipo desde la hoja.
    await page.goto("/es/personajes");
    await page.locator('[name="equipment"]').fill("Cuerda");
    const panel = page.getByRole("dialog", { name: "Agregar del herbolario" });
    await open(page.getByRole("button", { name: "Agregar del herbolario" }), panel);
    const option = panel.getByRole("option", { name: new RegExp(`^${name}`) });
    await expect(async () => {
      await panel.getByRole("combobox", { name: "Buscar en el herbolario" }).fill(name);
      await expect(option).toBeVisible({ timeout: 5_000 });
    }).toPass({ timeout: 30_000 });
    await option.click();
    await expect(page.locator('[name="equipment"]')).toHaveValue(`Cuerda, ${name}`);

    // Guardar y volver a abrir desde la biblioteca: la hoja muestra el nombre.
    const character = `E2E Herbolario ${Date.now()}`;
    await page.locator('[name="name"]').fill(character);
    await page.getByRole("button", { name: "Guardar" }).first().click();
    await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible(SAVED);
    await page.getByRole("link", { name: "Ver en tu biblioteca" }).click();
    await page.getByRole("listitem").filter({ hasText: character }).getByRole("link", { name: "Abrir" }).click();
    await expect(page.locator('[name="equipment"]')).toHaveValue(`Cuerda, ${name}`, SAVED);
    const characterUrl = page.url();

    // Se guardó por id: cambiarle el nombre a la tarjeta cambia el equipo del personaje.
    const renamed = `${name} seca`;
    await page.goto(`/es/arcana/herbolario?origen=mios&q=${encodeURIComponent(name)}`);
    const viewer = page.getByRole("dialog", { name });
    await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), viewer);
    const edit = page.getByRole("dialog", { name: "Editar entrada" });
    await open(viewer.getByRole("button", { name: "Editar" }), edit);
    await edit.getByLabel("Nombre", { exact: true }).fill(renamed);
    await edit.getByRole("button", { name: "Guardar tarjeta" }).click();
    await expect(edit).toBeHidden(SAVED);
    await page.goto(characterUrl);
    await expect(page.locator('[name="equipment"]')).toHaveValue(`Cuerda, ${renamed}`, SAVED);

    // Borrarla deja el nombre como texto en el equipo.
    await page.goto(`/es/arcana/herbolario?origen=mios&q=${encodeURIComponent(renamed)}`);
    const viewRenamed = page.getByRole("dialog", { name: renamed });
    await open(page.getByRole("button", { name: new RegExp(`^${renamed}`) }), viewRenamed);
    await viewRenamed.getByRole("button", { name: "Eliminar" }).click();
    await viewRenamed.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(viewRenamed).toBeHidden(SAVED);
    await page.goto(characterUrl);
    await expect(page.locator('[name="equipment"]')).toHaveValue(`Cuerda, ${renamed}`, SAVED);
  });
});
