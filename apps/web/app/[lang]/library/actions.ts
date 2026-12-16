"use server";

import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { refresh } from "next/cache";
import { ApiUnreachable, apiFetch } from "../../../lib/api";
import { KIND_ROUTES, type LibraryKind } from "../../../lib/library";
import { API_DOWN, apiErrorMessage } from "../characters/api-errors";

export type ShareResult = { ok: true; token: string } | { ok: false; error: string };
export type ActionResult = { ok: true } | { ok: false; error: string };

const ACTION_FAILED: Localized = {
  es: "No se pudo completar. Recargá la biblioteca y probá de nuevo.",
  en: "That didn't work. Reload the library and try again.",
  pt: "Não deu certo. Recarregue a biblioteca e tente de novo.",
};

/** `POST`/`DELETE` a `{api}/{id}{suffix}` del tipo. Devuelve la respuesta, o un mensaje ya traducido si falló. */
async function call(kind: LibraryKind, id: string, method: "POST" | "DELETE", suffix: string, locale: Locale) {
  const lang = isLocale(locale) ? locale : "es";
  const route = KIND_ROUTES[kind];
  if (!route) return { ok: false as const, error: translate(ACTION_FAILED, lang) };
  let res: Response;
  try {
    res = await apiFetch(`${route.api}/${encodeURIComponent(id)}${suffix}`, { method });
  } catch (error) {
    if (error instanceof ApiUnreachable) return { ok: false as const, error: translate(API_DOWN, lang) };
    throw error;
  }
  if (!res.ok) return { ok: false as const, error: await apiErrorMessage(res, ACTION_FAILED, lang) };
  return { ok: true as const, res };
}

/** Activa el link para compartir (o devuelve el que ya había). La URL la arma el navegador con su origen. */
export async function shareItem(kind: LibraryKind, id: string, locale: Locale): Promise<ShareResult> {
  const result = await call(kind, id, "POST", "/compartir", locale);
  if (!result.ok) return result;
  const { share_token } = (await result.res.json()) as { share_token: string };
  refresh();
  return { ok: true, token: share_token };
}

/** Deja de compartir: el link deja de funcionar. */
export async function unshareItem(kind: LibraryKind, id: string, locale: Locale): Promise<ActionResult> {
  const result = await call(kind, id, "DELETE", "/compartir", locale);
  if (!result.ok) return result;
  refresh();
  return { ok: true };
}

/**
 * Publica un personaje: aparece en los «personajes parecidos» de otros usuarios, que lo abren por su link compartido
 * (la API lo crea si no había).
 */
export async function publishItem(kind: LibraryKind, id: string, locale: Locale): Promise<ActionResult> {
  const result = await call(kind, id, "POST", "/publicar", locale);
  if (!result.ok) return result;
  refresh();
  return { ok: true };
}

/** Deja de aparecer en las sugerencias de otros. El link compartido sigue andando. */
export async function unpublishItem(kind: LibraryKind, id: string, locale: Locale): Promise<ActionResult> {
  const result = await call(kind, id, "DELETE", "/publicar", locale);
  if (!result.ok) return result;
  refresh();
  return { ok: true };
}

export async function deleteItem(kind: LibraryKind, id: string, locale: Locale): Promise<ActionResult> {
  const result = await call(kind, id, "DELETE", "", locale);
  if (!result.ok) return result;
  refresh();
  return { ok: true };
}
