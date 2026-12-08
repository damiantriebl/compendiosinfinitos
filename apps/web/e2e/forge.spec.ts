import { expect, test, type Locator, type Page } from "@playwright/test";
import { starAndWait } from "./stars";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// La Forja, con sus cinco pestañas (docs/specs/forge.md). Usa la API y la base de verdad (dev), con la sesión de
// auth.setup.ts; sin API levantada, se saltea. Los nombres de la SRD en español salen del seed completo (con las
// traducciones): donde importa el nombre se acepta también el inglés del seed provisorio.
const SAVED = { timeout: 20_000 };

test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

/** Con `next dev`, un clic antes de que React hidrate no hace nada: se reintenta hasta que aparece. */
async function open(trigger: Locator, dialog: Locator) {
  await expect(async () => {
    await trigger.click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass(SAVED);
}

/** Borra una tarjeta propia desde su vista, en la pestaña donde está. */
async function deleteCard(page: Page, path: string, name: string) {
  await page.goto(`${path}?origen=mios&q=${encodeURIComponent(name)}`);
  const viewer = page.getByRole("dialog", { name });
  await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), viewer);
  await viewer.getByRole("button", { name: "Eliminar" }).click();
  await viewer.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(viewer).toBeHidden(SAVED);
}

const TABS = [
  { name: "Armas", url: /\/es\/forja$/ },
  { name: "Armaduras", url: /\/es\/forja\/armaduras$/ },
  { name: "Objetos mágicos", url: /\/es\/forja\/objetos-magicos$/ },
  { name: "Baratijas", url: /\/es\/forja\/baratijas$/ },
  { name: "Objetos no mágicos", url: /\/es\/forja\/objetos-no-magicos$/ },
];

test("the five tabs are links, and only the current one is marked", async ({ page }) => {
  test.slow();
  await page.goto("/es/forja");
  await expect(page.getByRole("heading", { level: 1, name: "Forja" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Secciones de la Forja" });
  await expect(nav.getByRole("link")).toHaveCount(5);

  for (const tab of TABS) {
    const link = nav.getByRole("link", { name: new RegExp(`^${tab.name}`) });
    if (tab.name !== "Armas") await link.click();
    await expect(page).toHaveURL(tab.url);
    // El título es «Forja» en las cinco.
    await expect(page.getByRole("heading", { level: 1, name: "Forja" })).toBeVisible();
    for (const other of TABS) {
      const otherLink = nav.getByRole("link", { name: new RegExp(`^${other.name}`) });
      if (other === tab) await expect(otherLink).toHaveAttribute("aria-current", "page");
      else await expect(otherLink).not.toHaveAttribute("aria-current");
    }
  }

  // Las armas, en sus cuatro secciones: filas de título de una sola tabla, como en el libro.
  await page.goto("/es/forja");
  for (const section of [
    "Armas sencillas cuerpo a cuerpo",
    "Armas sencillas a distancia",
    "Armas marciales cuerpo a cuerpo",
    "Armas marciales a distancia",
  ]) {
    await expect(page.getByRole("rowgroup", { name: section, exact: true })).toBeVisible();
  }
  await expect(page.getByText("38 objetos")).toBeVisible();
  // Los mágicos avisan que las pociones están en el Herbolario.
  await page.goto("/es/forja/objetos-magicos");
  await expect(page.getByRole("main").getByRole("link", { name: "Herbolario", exact: true })).toHaveAttribute(
    "href",
    /\/es\/arcana\/herbolario\?categoria=potion$/,
  );
});

test("filters by section, and magic items by exact rarity", async ({ page }) => {
  await page.goto("/es/forja/armaduras");
  await page.getByLabel("Sección", { exact: true }).selectOption("heavy");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/\/es\/forja\/armaduras\?.*seccion=heavy/);
  await expect(page.getByRole("rowgroup", { name: "Armaduras pesadas", exact: true })).toBeVisible();
  await expect(page.getByRole("rowgroup", { name: "Armaduras ligeras", exact: true })).toHaveCount(0);
  await expect(page.getByRole("rowgroup", { name: "Escudos", exact: true })).toHaveCount(0);

  // La rareza es exacta, y «varía» es una opción más.
  await page.goto("/es/forja/objetos-magicos");
  await page.getByLabel("Rareza", { exact: true }).selectOption("varies");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/rareza=varies/);
  // Las filas de la lista (las secciones son regiones; las pestañas, no).
  const rows = page.getByRole("main").getByRole("region").getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  await expect(rows.filter({ hasText: "Varía" })).toHaveCount(count);
});

test("?ver=forge-1019 opens the Greatsword with its data in the locale's units", async ({ page }) => {
  await page.goto("/es/forja?ver=forge-1019");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: /^(Espadón|Greatsword)$/ })).toBeVisible(SAVED);
  await expect(dialog).toContainText("Forja · Arma marcial cuerpo a cuerpo");
  await expect(dialog).toContainText("2d6 cortante");
  await expect(dialog).toContainText("pesada, a dos manos");
  await expect(dialog).toContainText("rozar");
  // 50 po y 6 lb: en español, la mitad en kilos.
  await expect(dialog).toContainText("50 po");
  await expect(dialog).toContainText("3 kg");
  await expect(dialog).toContainText("SRD");

  // En inglés, libras y la abreviatura del oro en inglés.
  await page.goto("/en/forge?view=forge-1019");
  const en = page.getByRole("dialog", { name: "Greatsword" });
  await expect(en).toContainText("50 gp", SAVED);
  await expect(en).toContainText("6 lb");
  await expect(en).toContainText("Heavy, Two-Handed");

  // Un arma a distancia: el alcance en metros.
  await page.goto("/es/forja?ver=forge-1036");
  await expect(page.getByRole("dialog")).toContainText("munición (alcance 45/180 m; flecha)", SAVED);
});

test("an armor opened from the weapons tab redirects to the armor tab", async ({ page }) => {
  await page.goto("/es/forja?ver=forge-2010");
  await expect(page).toHaveURL(/\/es\/forja\/armaduras\?ver=forge-2010$/);
  const nav = page.getByRole("navigation", { name: "Secciones de la Forja" });
  await expect(nav.getByRole("link", { name: /^Armaduras/ })).toHaveAttribute("aria-current", "page");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Forja · Armadura pesada", SAVED);
  await expect(dialog).toContainText("16");
  await expect(dialog).toContainText("Fuerza mínima");
  await expect(dialog).toContainText("Desventaja en Sigilo");
  // Lo que tarda ponerse y quitarse sale de la sección.
  await expect(dialog).toContainText("10 minutos / 5 minutos");

  // Desde otro tomo también: Arcana la manda a la Forja, y la Forja a su pestaña.
  await page.goto("/es/arcana?ver=forge-2010");
  await expect(page).toHaveURL(/\/es\/forja\/armaduras\?ver=forge-2010$/);
});

test("a magic item of mine: created, published, starred, listed in the library and seen by others", async ({ page, browser }) => {
  test.slow();
  const name = `E2E Anillo ${Date.now()}`;

  await page.goto("/es/forja/objetos-magicos");
  const editor = page.getByRole("dialog", { name: "Nuevo objeto" });
  await open(page.getByRole("button", { name: "Nuevo objeto" }), editor);
  // «Nuevo objeto» arranca en la categoría de la pestaña.
  await expect(editor.getByLabel("Categoría", { exact: true })).toHaveValue("magic");
  await editor.getByLabel("Nombre", { exact: true }).fill(name);
  await editor.getByLabel("Sección", { exact: true }).selectOption({ label: "Anillos" });
  await editor.getByLabel("Rareza", { exact: true }).selectOption({ label: "Raro" });
  await editor.getByRole("checkbox", { name: "Requiere sintonización" }).check();
  await editor.getByLabel("Por quién", { exact: true }).fill("por un mago");
  await editor.getByLabel("Precio", { exact: true }).fill("500");
  await editor.getByLabel("Peso en kg", { exact: true }).fill("0,5");
  await editor
    .getByLabel("Descripción", { exact: true })
    .fill("Brilla de noche.\n\n| d4 | Color |\n| --- | --- |\n| 1 | Rojo |\n| 2 | Azul |\n\n• Primera cara\n\n• Segunda cara");
  await editor.getByRole("checkbox", { name: "Publicar para la comunidad" }).check();
  await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(editor).toBeHidden(SAVED);

  const row = page.getByRole("region", { name: "Anillos" }).getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText("Tuyo");
  await expect(row).toContainText("Raro");

  // La estrella: el nombre cambia al marcarla («Marcar…» → «Quitar…»), así que se busca por «favorito».
  await starAndWait(page, row.getByRole("button", { name: /favorito/ }));
  await page.goto("/es/forja/objetos-magicos?origen=favoritos");
  await expect(page.getByRole("listitem").filter({ hasText: name })).toBeVisible();

  // La tarjeta abierta: rareza en femenino o masculino según el objeto, sintonización, la tabla y la lista.
  const viewer = page.getByRole("dialog", { name });
  await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), viewer);
  await expect(viewer).toContainText("Forja · Anillo, raro");
  await expect(viewer).toContainText("Requiere sintonización por un mago");
  await expect(viewer).toContainText("500 po");
  await expect(viewer).toContainText("0,5 kg");
  await expect(viewer).toContainText("Mi tarjeta");
  await expect(viewer.getByRole("table")).toBeVisible();
  await expect(viewer.getByRole("columnheader", { name: "Color" })).toBeVisible();
  await expect(viewer.getByRole("cell", { name: "Azul" })).toBeVisible();
  await expect(viewer.getByRole("listitem")).toHaveCount(2);
  await page.keyboard.press("Escape");

  // Publicada: otro, sin sesión, la ve en «Comunidad».
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guestPage = await guest.newPage();
  await guestPage.goto(`/es/forja/objetos-magicos?origen=comunidad&q=${encodeURIComponent(name)}`);
  await expect(guestPage.getByRole("listitem").filter({ hasText: name })).toContainText("Comunidad", SAVED);
  await guest.close();

  // La biblioteca la lista como de la Forja y la abre en su pestaña.
  await page.goto("/es/biblioteca");
  const item = page.getByRole("listitem").filter({ hasText: name });
  await expect(item).toContainText("Forja");
  await expect(item).toContainText("Anillo");
  await item.getByRole("link", { name }).click();
  await expect(page).toHaveURL(/\/es\/forja\/objetos-magicos\?ver=forge-\d+$/);
  await expect(page.getByRole("dialog", { name })).toContainText("Brilla de noche.", SAVED);

  await deleteCard(page, "/es/forja/objetos-magicos", name);
});

test("a weapon of mine keeps its range in feet: written in meters, read in feet", async ({ page }) => {
  test.slow();
  const name = `E2E Hacha ${Date.now()}`;

  await page.goto("/es/forja");
  const editor = page.getByRole("dialog", { name: "Nuevo objeto" });
  await open(page.getByRole("button", { name: "Nuevo objeto" }), editor);
  await expect(editor.getByLabel("Categoría", { exact: true })).toHaveValue("weapon");
  await editor.getByLabel("Nombre", { exact: true }).fill(name);
  await editor.getByLabel("Daño", { exact: true }).fill("1d6");
  await editor.getByLabel("Tipo de daño", { exact: true }).selectOption("slashing");
  await editor.getByLabel("Dominio", { exact: true }).selectOption("vex");
  await editor.getByRole("checkbox", { name: "Ligera" }).check();
  await editor.getByRole("checkbox", { name: "Arrojadiza" }).check();
  await editor.getByLabel("Arrojadiza: Alcance normal en m", { exact: true }).fill("18");
  await editor.getByLabel("Arrojadiza: Alcance largo en m", { exact: true }).fill("6");
  await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
  // Normal mayor que largo: se avisa antes de mandarlo.
  await expect(editor.getByRole("alert")).toContainText("El alcance normal no puede ser mayor que el largo.");
  await editor.getByLabel("Arrojadiza: Alcance normal en m", { exact: true }).fill("6");
  await editor.getByLabel("Arrojadiza: Alcance largo en m", { exact: true }).fill("18");
  await editor.getByLabel("Precio", { exact: true }).fill("5");
  await editor.getByLabel("Moneda", { exact: true }).selectOption("sp");
  await editor.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(editor).toBeHidden(SAVED);

  const row = page.getByRole("rowgroup", { name: "Armas sencillas cuerpo a cuerpo" }).getByRole("row").filter({ hasText: name });
  await expect(row).toContainText("1d6 cortante");
  const viewer = page.getByRole("dialog", { name });
  await open(page.getByRole("button", { name: new RegExp(`^${name}`) }), viewer);
  await expect(viewer).toContainText("ligera, arrojadiza (alcance 6/18 m)");
  await expect(viewer).toContainText("hostigar");
  await expect(viewer).toContainText("5 pp");

  // Se guardó en pies: en inglés, 20/60.
  await page.goto("/es/biblioteca");
  const href = await page.getByRole("listitem").filter({ hasText: name }).getByRole("link", { name }).getAttribute("href");
  const id = /forge-(\d+)/.exec(href ?? "")?.[1];
  expect(id).toBeTruthy();
  await page.goto(`/en/forge?view=forge-${id}`);
  await expect(page.getByRole("dialog", { name })).toContainText("Light, Thrown (Range 20/60 ft)", SAVED);
  await expect(page.getByRole("dialog", { name })).toContainText("5 sp");

  // Editarla no cambia el alcance por redondeo.
  await page.goto(`/es/forja?ver=forge-${id}`);
  const again = page.getByRole("dialog", { name });
  const edit = page.getByRole("dialog", { name: "Editar objeto" });
  await open(again.getByRole("button", { name: "Editar" }), edit);
  await expect(edit.getByLabel("Arrojadiza: Alcance normal en m", { exact: true })).toHaveValue("6");
  await edit.getByRole("button", { name: "Guardar tarjeta" }).click();
  await expect(edit).toBeHidden(SAVED);
  await page.goto(`/en/forge?view=forge-${id}`);
  await expect(page.getByRole("dialog", { name })).toContainText("Range 20/60 ft", SAVED);

  await deleteCard(page, "/es/forja", name);
});
