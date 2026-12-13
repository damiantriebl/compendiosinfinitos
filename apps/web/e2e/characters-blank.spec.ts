import { expect, test } from "@playwright/test";

// Una hoja sin nada escrito no se guarda. No llega a la API: anda sin ella levantada.
test("a blank sheet can't be saved", async ({ page }) => {
  await page.goto("/es/personajes");
  // Dos «Guardar»: el de la cabecera y el de la lámina del retrato (sin guardar todavía).
  const buttons = page.getByRole("button", { name: "Guardar", exact: true });
  const hint = page.getByText("Escribí algo en la hoja para poder guardarla.");
  const expectAll = async (enabled: boolean) => {
    await expect(buttons).toHaveCount(2);
    for (const button of await buttons.all()) {
      if (enabled) await expect(button).toBeEnabled();
      else await expect(button).toBeDisabled();
    }
  };

  await expectAll(false);
  await expect(hint).toBeVisible();

  // Con algo escrito se habilita; al borrarlo vuelve a quedar en blanco.
  const name = page.locator('[name="name"]');
  await name.fill("Aldric");
  await expectAll(true);
  await expect(hint).toBeHidden();

  await name.fill("   ");
  await expectAll(false);
});
