"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { Character } from "@repo/rules";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

const SAVE_FAILED: Localized = {
  es: "No se pudo guardar el personaje. Revisá la hoja y probá de nuevo.",
  en: "The character couldn't be saved. Check the sheet and try again.",
  pt: "Não foi possível salvar o personagem. Revise a ficha e tente de novo.",
};
const API_DOWN: Localized = {
  es: "El compendio no responde. Probá de nuevo en un rato.",
  en: "The compendium isn't responding. Try again in a moment.",
  pt: "O compêndio não está respondendo. Tente de novo daqui a pouco.",
};

/**
 * Guarda la hoja en la base vía FastAPI. Sin `id` crea (`POST /personajes`); con `id` reemplaza (`PUT`).
 *
 * La hoja se convierte al payload compacto acá, en el servidor; cuando exista el motor en Python, esta conversión
 * pasa a `POST /personajes/hoja` (spec characters-web-api). La URL de la API nunca llega al navegador.
 */
export async function saveCharacter(sheet: Parameters<typeof Character.fromSheetValues>[0], locale: Locale, id?: string): Promise<SaveResult> {
  const lang = isLocale(locale) ? locale : "es";
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return { ok: false, error: translate(API_DOWN, lang) };

  let payload: unknown;
  try {
    payload = Character.fromSheetValues(sheet, lang).toJSON();
  } catch {
    return { ok: false, error: translate(SAVE_FAILED, lang) };
  }

  let res: Response;
  try {
    res = await fetch(id ? `${apiUrl}/personajes/${encodeURIComponent(id)}` : `${apiUrl}/personajes`, {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload, locale: lang }),
      cache: "no-store",
      // Neon puede tardar en despertar: más que eso es que la API está caída.
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, error: translate(API_DOWN, lang) };
  }
  if (!res.ok) {
    if (process.env.NODE_ENV !== "production") console.warn("[characters] save failed:", res.status, await res.text());
    return { ok: false, error: translate(res.status >= 500 ? API_DOWN : SAVE_FAILED, lang) };
  }
  const saved = (await res.json()) as { id: string };
  return { ok: true, id: saved.id };
}
