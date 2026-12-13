import { expect, test } from "@playwright/test";

test("the drawer explains the three ways to roll ability scores", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await expect(drawer.getByLabel("Puntuaciones")).toHaveValue("standard");
  await drawer.getByRole("button", { name: "¿Cómo funciona?" }).click();

  const guide = page.getByRole("dialog", { name: "Cómo se generan las puntuaciones" });
  await expect(guide).toBeVisible();
  for (const method of ["Estándar", "Heroico", "Por puntos"]) {
    await expect(guide.getByRole("heading", { name: method })).toBeVisible();
  }
  await expect(guide.getByRole("table")).toContainText("Costo de cada puntuación");
  await guide.getByRole("button", { name: "Cerrar" }).click();
  await expect(guide).toBeHidden();
  // El drawer sigue abierto, con lo elegido.
  await expect(drawer).toBeVisible();
});

test("point buy: the generator spends 27 points and the sheet editor redistributes them", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Puntuaciones").selectOption({ label: "Por puntos" });
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();
  // Terminó de generar: hay nombre y la hoja se puede editar (mientras escribe es de solo lectura).
  await expect(page.locator('[name="name"]')).not.toHaveValue("", { timeout: 20_000 });
  await expect(page.locator('[name="name"]')).not.toHaveAttribute("readonly", { timeout: 20_000 });

  // El arreglo de la compra de puntos, repartido por la clase: 15, 14, 13, 12, 10 y 8.
  const scores = await Promise.all(
    ["str", "dex", "con", "int", "wis", "cha"].map((a) => page.locator(`[name="${a}.score"]`).inputValue()),
  );
  expect(scores.map(Number).sort((p, q) => q - p)).toEqual([15, 14, 13, 12, 10, 8]);

  const trigger = page.getByRole("button", { name: "Compra de puntos · 27/27" });
  await trigger.click();
  const editor = page.getByRole("dialog", { name: "Compra de puntos" });
  await expect(editor.getByText("Puntos restantes")).toBeVisible();

  // Todo en 8 y Fuerza hasta 15: quedan 18 puntos.
  await editor.getByRole("button", { name: "Todo en 8" }).click();
  const raise = editor.getByRole("button", { name: "Subir Fuerza" });
  for (let i = 0; i < 7; i++) await raise.click();
  await expect(raise).toBeDisabled();
  await expect(editor.getByText("18", { exact: true })).toBeVisible();
  await editor.getByRole("button", { name: "Aplicar" }).click();
  await expect(editor).toBeHidden();

  // La hoja tiene las puntuaciones nuevas y lo que depende de ellas.
  await expect(page.locator('[name="str.score"]')).toHaveValue("15");
  await expect(page.locator('[name="str.mod"]')).toHaveValue("+2");
  await expect(page.locator('[name="dex.score"]')).toHaveValue("8");
  await expect(page.locator('[name="dex.mod"]')).toHaveValue("-1");
  await expect(page.getByRole("button", { name: "Compra de puntos · 9/27" })).toBeVisible();

  // Escrita a mano fuera de las reglas, el rótulo lo avisa y el editor propone empezar de nuevo.
  await page.locator('[name="dex.score"]').fill("16");
  await page.getByRole("button", { name: "Compra de puntos · modificada" }).click();
  await expect(page.getByRole("dialog", { name: "Compra de puntos" }).getByRole("alert")).toBeVisible();
});

test("heroic rolls never go below 6", async ({ page }) => {
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Puntuaciones").selectOption({ label: "Heroico" });
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  // Terminó de generar: hay nombre y la hoja se puede editar (mientras escribe es de solo lectura).
  await expect(page.locator('[name="name"]')).not.toHaveValue("", { timeout: 20_000 });
  await expect(page.locator('[name="name"]')).not.toHaveAttribute("readonly", { timeout: 20_000 });
  for (const a of ["str", "dex", "con", "int", "wis", "cha"]) {
    const score = Number(await page.locator(`[name="${a}.score"]`).inputValue());
    expect(score).toBeGreaterThanOrEqual(6);
    expect(score).toBeLessThanOrEqual(18);
  }
  // Sin compra de puntos no hay rótulo ni editor.
  await expect(page.getByRole("button", { name: /Compra de puntos/ })).toHaveCount(0);
});
