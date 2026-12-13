"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { Character, type Catalog } from "@repo/rules";
import { ApiUnreachable, apiFetch } from "../../../lib/api";
import { API_DOWN, apiErrorMessage } from "./api-errors";
import { isBlankSheet } from "./contract";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

const SAVE_FAILED: Localized = {
  es: "No se pudo guardar el personaje. Revisá la hoja y probá de nuevo.",
  en: "The character couldn't be saved. Check the sheet and try again.",
  pt: "Não foi possível salvar o personagem. Revise a ficha e tente de novo.",
};

const BLANK_SHEET: Localized = {
  es: "Escribí algo en la hoja para poder guardarla.",
  en: "Write something on the sheet to save it.",
  pt: "Escreva algo na ficha para poder salvá-la.",
};

/**
 * Guarda la hoja en la base vía FastAPI. Sin `id` crea (`POST /personajes`); con `id` reemplaza (`PUT`).
 *
 * La hoja se convierte al payload compacto acá, en el servidor; cuando exista el motor en Python, esta conversión
 * pasa a `POST /personajes/hoja` (spec characters-web-api). La URL de la API nunca llega al navegador.
 *
 * Pide sesión: `apiFetch` manda el JWT de Neon Auth y la API guarda el personaje a nombre de ese usuario.
 *
 * `catalog` es el que vino con el personaje, más lo elegido en el buscador: los conjuros, las dotes, el equipo del
 * herbolario y de la Forja, y las armas y la armadura de la Forja cuyo nombre está ahí se guardan como id. Llega desde
 * el navegador, así que a lo sumo el dueño se asigna otra tarjeta de la base a su propio personaje; el esquema de la
 * API igual valida el payload.
 */
export async function saveCharacter(
  sheet: Parameters<typeof Character.fromSheetValues>[0],
  locale: Locale,
  id?: string,
  catalog?: Catalog,
): Promise<SaveResult> {
  const lang = isLocale(locale) ? locale : "es";
  // La UI ya deshabilita «Guardar» con la hoja en blanco, pero la Server Action se puede llamar sin ella.
  if (isBlankSheet(sheet)) return { ok: false, error: translate(BLANK_SHEET, lang) };
  let payload: unknown;
  try {
    payload = Character.fromSheetValues(sheet, lang, catalog).toJSON();
  } catch {
    return { ok: false, error: translate(SAVE_FAILED, lang) };
  }

  let res: Response;
  try {
    res = await apiFetch(id ? `/personajes/${encodeURIComponent(id)}` : "/personajes", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({ payload, locale: lang }),
    });
  } catch (error) {
    if (error instanceof ApiUnreachable) return { ok: false, error: translate(API_DOWN, lang) };
    throw error;
  }
  if (!res.ok) {
    if (process.env.NODE_ENV !== "production") console.warn("[characters] save failed:", res.status);
    return { ok: false, error: await apiErrorMessage(res, SAVE_FAILED, lang) };
  }
  const saved = (await res.json()) as { id: string };
  return { ok: true, id: saved.id };
}
