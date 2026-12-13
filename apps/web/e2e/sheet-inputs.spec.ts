import { expect, test } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

test("numeric fields reject letters and move with the arrows", async ({ page }) => {
  await page.goto("/es/personajes");
  const initiative = page.locator('[name="initiative"]');
  await initiative.fill("+2");
  await initiative.pressSequentially("abc");
  await expect(initiative).toHaveValue("+2");
  await initiative.press("ArrowUp");
  await expect(initiative).toHaveValue("+3");

  const save = page.locator('[name="dex.save"]');
  await save.pressSequentially("x1");
  await expect(save).toHaveValue("1");
  await save.blur();
  await expect(save).toHaveValue("+1");

  const level = page.locator('[name="level"]');
  await level.fill("3");
  await level.press("ArrowUp");
  await expect(level).toHaveValue("4");
  await level.fill("99");
  await level.blur();
  await expect(level).toHaveValue("20");

  const speed = page.locator('[name="speed"]');
  await speed.fill("9");
  await speed.press("ArrowUp");
  await expect(speed).toHaveValue("10,5 m");
});

test("size and alignment are closed lists; species offers the SRD list", async ({ page }) => {
  await page.goto("/es/personajes");
  await page.locator('select[name="size"]').selectOption("P");
  await expect(page.locator('select[name="size"]')).toHaveValue("P");
  const alignment = page.locator('select[name="alignment"]');
  await alignment.selectOption({ label: "Caótico bueno" });
  await expect(alignment).toHaveValue("Caótico bueno");

  const species = page.locator('input[name="species"]');
  await species.click();
  await species.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Enano" })).toBeVisible();
});

test("multiclass in the class panel: the level is the sum", async ({ page }) => {
  await page.goto("/es/personajes");
  await page.locator('[name="class"]').click();
  const classes = page.getByRole("dialog", { name: "Clases del personaje" });
  // `exact`: sin él, «Clase» también encuentra el combobox «Subclase» de la fila.
  const classInputs = classes.getByRole("combobox", { name: "Clase", exact: true });
  await classInputs.first().fill("Guerrero");
  await classes.getByRole("spinbutton", { name: "Nivel" }).fill("3");
  await classes.getByRole("button", { name: "Agregar clase" }).click();
  await classInputs.nth(1).fill("Mago");
  await classes.getByRole("spinbutton", { name: "Nivel" }).nth(1).press("ArrowUp");
  await classes.getByRole("button", { name: "Listo" }).click();

  await expect(page.locator('[name="class"]')).toHaveValue("Guerrero 3 / Mago 2");
  await expect(page.locator('[name="level"]')).toHaveValue("5");
  await expect(page.locator('[name="level"]')).toHaveAttribute("readonly", "");
});

test("a homebrew class keeps its hit die after saving and reopening", async ({ page, request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);

  const name = `E2E Artificiera ${Date.now()}`;
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();
  await page.locator('[name="name"]').fill(name);

  await page.locator('[name="class"]').click();
  const classes = page.getByRole("dialog", { name: "Clases del personaje" });
  await classes.getByRole("combobox", { name: "Clase" }).fill("Artificiero");
  const homebrew = classes.getByRole("group", { name: /Clase propia/ });
  await homebrew.getByRole("combobox", { name: "Dado de golpe" }).selectOption("10");
  await homebrew.getByRole("checkbox", { name: "Inteligencia" }).check();
  await homebrew.getByRole("checkbox", { name: "Constitución" }).check();
  await classes.getByRole("button", { name: "Listo" }).click();
  await page.locator('[name="level"]').fill("3");

  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });

  await page.goto("/es/biblioteca");
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toContainText("Artificiero");
  await card.getByRole("link", { name: "Abrir" }).click();
  await expect(page.locator('[name="class"]')).toHaveValue("Artificiero");
  await expect(page.locator('[name="hit_dice_max"]')).toHaveValue("3d10");
  await page.locator('[name="class"]').click();
  await expect(page.getByRole("group", { name: /Clase propia/ }).getByRole("checkbox", { name: "Inteligencia" })).toBeChecked();
});
