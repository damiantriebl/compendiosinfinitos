import { expect, test } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Usa la API y la base de verdad (dev), con la sesión de auth.setup.ts. Sin API levantada, se saltea. El vector lo
// calcula la API con su `OPENAI_API_KEY`: sin clave, la tira no aparece y el test falla en ese paso.
// Que un personaje publicado por otro usuario aparezca (y uno privado no) lo cubre `apps/api/tests/test_similar_characters.py`.
test.beforeEach(async ({ request }) => {
  const up = await request.get(`${API_URL}/health`, { timeout: 5_000 }).then((r) => r.ok(), () => false);
  test.skip(!up, `La API no responde en ${API_URL}`);
});

test("saved character → similar strip → publish and unpublish from the library → delete", async ({ page }) => {
  // Varias páginas que `next dev` compila la primera vez, y el vector se calcula después de guardar.
  test.slow();
  const name = `E2E Parecidos ${Date.now()}`;

  // Dos personajes del mismo concepto: el primero asegura que el segundo tenga al menos un parecido propio.
  for (const suffix of ["A", "B"]) {
    await page.goto("/es/personajes?generar");
    const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
    await drawer.getByLabel("Descripción").fill("Astrónoma élfica que dibuja mapas del cielo en una torre del bosque.");
    await drawer.getByRole("button", { name: "Generar personaje" }).click();
    await expect(drawer).toBeHidden();
    await page.locator('[name="name"]').fill(`${name} ${suffix}`);
    await page.getByRole("button", { name: "Guardar" }).first().click();
    await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });
  }

  // La hoja guardada: el vector se calcula en una tarea de fondo, así que puede hacer falta recargar.
  await page.getByRole("link", { name: "Ver en tu biblioteca" }).click();
  await expect(page).toHaveURL(/\/es\/biblioteca$/);
  const card = page.getByRole("listitem").filter({ hasText: `${name} B` });
  await card.getByRole("link", { name: "Abrir" }).click();
  await expect(page).toHaveURL(/\/es\/personajes\/[0-9a-f-]{36}$/);
  const strip = page.getByRole("region", { name: "Personajes parecidos" });
  await expect(async () => {
    await page.reload();
    await expect(strip).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  // Nunca se sugiere a sí mismo, y los propios llevan la marca «Tuyo».
  await expect(strip.getByRole("link", { name: `${name} B`, exact: true })).toHaveCount(0);
  await expect(strip.getByText("Tuyo", { exact: true }).first()).toBeVisible();

  // Publicar desde la biblioteca: crea el link (queda «Compartido») y muestra el aviso.
  await page.goto("/es/biblioteca");
  const item = page.getByRole("listitem").filter({ hasText: `${name} B` });
  await item.getByRole("button", { name: "Publicar", exact: true }).click();
  const unpublish = item.getByRole("button", { name: "Despublicar" });
  await expect(unpublish).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  await expect(item.getByText("Compartido", { exact: true })).toBeVisible();
  await expect(item.getByText(/aparece en los «personajes parecidos» de otros usuarios/)).toBeVisible();

  // Despublicar: el link sigue andando.
  await unpublish.click();
  await expect(item.getByRole("button", { name: "Publicar", exact: true })).toHaveAttribute("aria-pressed", "false", {
    timeout: 20_000,
  });
  await expect(item.getByText("Compartido", { exact: true })).toBeVisible();

  // Limpieza: los dos personajes.
  for (const suffix of ["A", "B"]) {
    const row = page.getByRole("listitem").filter({ hasText: `${name} ${suffix}` });
    await row.getByRole("button", { name: "Eliminar" }).click();
    await row.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: `${name} ${suffix}` })).toHaveCount(0, { timeout: 20_000 });
  }
});
