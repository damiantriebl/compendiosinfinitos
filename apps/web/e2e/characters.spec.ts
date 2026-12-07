import { expect, test } from "@playwright/test";

test("the home page opens the character generator", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "Crear un personaje" }).click();
  await expect(page).toHaveURL(/\/es\/personajes\?generar/);
  await expect(page.getByRole("dialog", { name: "Nuevo personaje" })).toBeVisible();
});

test("/es/hoja redirects to /es/personajes", async ({ page }) => {
  await page.goto("/es/hoja");
  await expect(page).toHaveURL(/\/es\/personajes$/);
});

test("generating a character fills the sheet and closes the drawer", async ({ page }) => {
  await page.goto("/es/personajes");
  await page.getByRole("button", { name: "Generar con IA" }).first().click();

  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Descripción").fill("Herrera tuerta de un pueblo minero.");
  // Las opciones envían el id en inglés y muestran el label en español.
  await drawer.getByLabel("Entorno").selectOption({ label: "Puerto" });
  await drawer.getByLabel("Actitud").selectOption({ label: "Hostil" });
  await expect(drawer.getByLabel("Entorno")).toHaveValue("port");
  await expect(drawer.getByLabel("Actitud")).toHaveValue("hostile");
  await drawer.getByRole("button", { name: "Generar personaje" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="species"]').first()).not.toHaveValue("");
  await expect(page.locator('[name="background"]')).not.toHaveValue("");
  await expect(page.locator('[name="name"]')).not.toHaveValue("");
  const backstory = page.locator('[name="backstory_personality"]');
  await expect(backstory).toHaveValue(/Herrera tuerta/);
  await expect(backstory).toHaveValue(/puerto/);
  await expect(backstory).toHaveValue(/No quiere aventureros cerca/);

  await page.getByRole("button", { name: "Hoja en blanco" }).click();
  await expect(page.locator('[name="name"]')).toHaveValue("");
});

test("the sheet fills in live while the character is being written", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByRole("button", { name: "Generar personaje" }).click();

  // El drawer se cierra enseguida y la hoja se llena mientras el generador sigue escribiendo.
  await expect(drawer).toBeHidden();
  const stage = page.getByRole("status").filter({ hasText: "Escribiendo el personaje…" });
  await expect(stage).toBeVisible();
  await expect(page.locator('[name="name"]')).not.toHaveValue("");
  await expect(stage).toBeVisible();
  // Mientras escribe, la hoja no se edita (lo que llega la pisaría).
  await expect(page.locator('[name="name"]')).toHaveAttribute("readonly", "");

  // Al terminar, el resumen reemplaza a la etapa y la hoja se puede editar.
  await expect(stage).toBeHidden();
  await expect(page.locator('[name="name"]')).not.toHaveAttribute("readonly");
  await expect(page.locator('[name="backstory_personality"]')).not.toHaveValue("");
});

test("generating keeps what was already filled in on the sheet", async ({ page }) => {
  await page.goto("/es/personajes");
  await page.locator('[name="name"]').fill("Brunilda");
  await page.locator('[name="species"]').first().fill("Enano");
  await page.getByRole("button", { name: "Generar con IA" }).first().click();

  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await expect(drawer.getByText("Lo que ya está en la ficha se queda.")).toBeVisible();
  await drawer.getByRole("button", { name: "Generar personaje" }).click();

  await expect(drawer).toBeHidden();
  // Lo cargado se queda; el resto lo completa el generador.
  await expect(page.locator('[name="name"]')).toHaveValue("Brunilda");
  await expect(page.locator('[name="species"]').first()).toHaveValue("Enano");
  await expect(page.locator('[name="background"]')).not.toHaveValue("");
});

test("the description can ask for an adventurer: the class comes from it", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Descripción").fill("Exploradora de la frontera, rastrea orcos.");
  await drawer.getByRole("button", { name: "Generar personaje" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="class"]')).toHaveValue(/Explorador/);
  await expect(page.locator('[name="level"]')).toHaveValue(/^[1-5]$/);
});

test("a class already written on the sheet is kept and gets a level", async ({ page }) => {
  await page.goto("/es/personajes");
  // La clase no se escribe a mano: se elige en el panel de clases.
  await page.locator('[name="class"]').click();
  const classes = page.getByRole("dialog", { name: "Clases del personaje" });
  await classes.getByRole("combobox", { name: "Clase" }).fill("Guerrero");
  await classes.getByRole("button", { name: "Listo" }).click();
  await expect(classes).toBeHidden();
  await page.getByRole("button", { name: "Generar con IA" }).first().click();
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByRole("button", { name: "Generar personaje" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="class"]')).toHaveValue("Guerrero");
  await expect(page.locator('[name="level"]')).toHaveValue(/^[1-5]$/);
});

test("tones are toggle buttons, up to three", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });

  for (const name of ["Sombrío", "Cómico", "Entrañable"]) await drawer.getByRole("button", { name }).click();
  await expect(drawer.getByRole("button", { name: "Cómico" })).toHaveAttribute("aria-pressed", "true");
  // Con tres elegidos, el resto queda deshabilitado.
  await expect(drawer.getByRole("button", { name: "Heroico" })).toBeDisabled();

  await drawer.getByRole("button", { name: "Cómico" }).click();
  await expect(drawer.getByRole("button", { name: "Cómico" })).toHaveAttribute("aria-pressed", "false");
  await expect(drawer.getByRole("button", { name: "Heroico" })).toBeEnabled();
});

test("generating a character in English fills the sheet in English", async ({ page }) => {
  await page.goto("/en/characters?generate");

  const drawer = page.getByRole("dialog", { name: "New character" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("Whatever is already on the sheet stays.")).toBeVisible();
  await drawer.getByLabel("Setting").selectOption({ label: "Port" });
  await expect(drawer.getByLabel("Setting")).toHaveValue("port");
  await drawer.getByRole("button", { name: "Generate character" }).click();

  await expect(drawer).toBeHidden();
  await expect(page.locator('[name="species"]').first()).not.toHaveValue("");
  await expect(page.locator('[name="backstory_personality"]')).toHaveValue(/port town/);
});
