import { expect, test } from "@playwright/test";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// Dibuja un retrato de punta a punta con el proveedor falso de la API: no llama a ningún proveedor ni gasta saldo. Hace falta
// la API levantada con `PORTRAITS_BACKEND=mock` y `PORTRAIT_STORAGE_DIR=.portraits`; si no, se saltea (con el
// proveedor real, cada corrida costaría una imagen).
test.beforeEach(async ({ request }) => {
  const health = await request
    .get(`${API_URL}/health`, { timeout: 5_000 })
    .then((r) => (r.ok() ? (r.json() as Promise<{ portraits?: string }>) : null), () => null);
  test.skip(health?.portraits !== "mock", `La API en ${API_URL} no está con PORTRAITS_BACKEND=mock`);
});

test("illustrate once: the portrait shows in the sheet, the library and the shared link", async ({ page, browser }) => {
  // Recorre generar, guardar, ilustrar, la biblioteca y el link compartido: con la suite en paralelo, los 30 s por
  // defecto no alcanzan.
  test.setTimeout(120_000);
  const name = `E2E retrato ${Date.now()}`;
  const starts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && /\/api\/characters\/[^/]+\/portrait$/.test(new URL(r.url()).pathname)) starts.push(r.url());
  });

  // Crear y guardar la ficha no pide ninguna imagen: el retrato es un paso aparte.
  await page.goto("/es/personajes?generar");
  const drawer = page.getByRole("dialog", { name: "Nuevo personaje" });
  await drawer.getByLabel("Descripción").fill("Exploradora de los pantanos, capa verde y arco largo.");
  await drawer.getByRole("button", { name: "Generar personaje" }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("button", { name: "Ilustrar personaje" })).toHaveCount(0);

  await page.locator('[name="name"]').fill(name);
  await page.getByRole("button", { name: "Guardar" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado en el compendio." })).toBeVisible({ timeout: 20_000 });
  expect(starts).toEqual([]);

  // Ya guardada: el botón, con lo que cuesta y lo que queda, antes del clic.
  const illustrate = page.getByRole("button", { name: "Ilustrar personaje" });
  const cost = page.getByText(/Usa 1 retrato de tu cupo\. Te quedan (\d+) de (\d+) este mes\./);
  const exhausted = page.getByText(/Ya usaste los \d+ retratos de este mes/);
  await expect(cost.or(exhausted)).toBeVisible({ timeout: 20_000 });
  // La cuenta de prueba comparte el cupo mensual entre corridas.
  test.skip(await exhausted.isVisible(), "La cuenta de prueba agotó el cupo de retratos de este mes");
  const remaining = Number((await cost.textContent())!.match(/Te quedan (\d+)/)![1]);

  await illustrate.click();
  const portrait = page.getByRole("img", { name: "Retrato" });
  await expect(portrait).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => portrait.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(illustrate).toHaveCount(0);
  expect(starts).toHaveLength(1);
  // Va dentro de la hoja, junto a la historia completa (página 3), y se abre en grande al tocarlo.
  const inSheet = page.locator('.sheet-page[data-page="3"]').getByRole("button", { name: /Retrato.*Ver en grande/ });
  await expect(inSheet).toBeVisible();
  await inSheet.click();
  const viewer = page.getByRole("dialog");
  await expect(viewer.getByRole("button", { name: "Acercar" })).toBeVisible();
  await viewer.getByRole("button", { name: "Acercar" }).click();
  await expect(viewer.getByRole("button", { name: "Alejar" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();

  // Reabrir la ficha reutiliza el archivo: mismo retrato, sin botón y sin otro pedido de generación.
  const { token } = (await (await page.request.get("/api/auth/token")).json()) as { token: string };
  const auth = { Authorization: `Bearer ${token}` };
  const found = (await (await page.request.get(`${API_URL}/personajes?name=${encodeURIComponent(name)}`, { headers: auth })).json()) as {
    id: string;
  }[];
  expect(found).toHaveLength(1);
  const id = found[0]!.id;

  await page.goto(`/es/personajes/${id}`);
  await expect(page.getByRole("img", { name: `Retrato de ${name}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ilustrar personaje" })).toHaveCount(0);
  expect(starts).toHaveLength(1);

  // Se cobró una sola vez.
  const state = (await (await page.request.get(`/api/characters/${id}/portrait/status`)).json()) as {
    portrait: { status: string };
    quota: { remaining: number };
  };
  expect(state.portrait.status).toBe("ready");
  expect(state.quota.remaining).toBe(remaining - 1);

  // La biblioteca muestra la miniatura.
  await page.goto("/es/biblioteca");
  await expect(page.locator(`img[src^="/api/characters/${id}/portrait"]`)).toBeVisible();

  // Compartida: quien tiene el link ve el retrato sin cuenta, y no puede pedir uno.
  const shared = (await (await page.request.post(`${API_URL}/personajes/${id}/compartir`, { headers: auth })).json()) as {
    share_token: string;
  };
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const guest = await visitor.newPage();
    await guest.goto(`/es/compartido/${shared.share_token}`);
    const guestPortrait = guest.getByRole("img", { name: `Retrato de ${name}` });
    await expect(guestPortrait).toBeVisible();
    await expect.poll(() => guestPortrait.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(guest.getByRole("button", { name: "Ilustrar personaje" })).toHaveCount(0);
    // La imagen del dueño pide sesión; pedir un retrato, también.
    expect((await guest.request.get(`/api/characters/${id}/portrait`)).status()).not.toBe(200);
    const attempt = await guest.request.post(`/api/characters/${id}/portrait`, { data: { locale: "es" } });
    expect(attempt.ok()).toBe(false);

    // Al dejar de compartir, la imagen deja de verse.
    await page.request.delete(`${API_URL}/personajes/${id}/compartir`, { headers: auth });
    expect((await guest.request.get(`/api/shared/${shared.share_token}/portrait`)).status()).toBe(404);
  } finally {
    await visitor.close();
  }

  // Limpieza: borrar el personaje borra también el archivo.
  await page.request.delete(`${API_URL}/personajes/${id}`, { headers: auth });
});
