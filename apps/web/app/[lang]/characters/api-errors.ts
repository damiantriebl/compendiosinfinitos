/**
 * Mensajes para el usuario según lo que respondió FastAPI. Lo comparten guardar y generar, en el servidor y en el
 * cliente (solo depende de `@repo/i18n`).
 *
 * No lleva "use server": un archivo de Server Actions solo puede exportar funciones async.
 */
import { translate, type Locale, type Localized } from "@repo/i18n";

export const API_DOWN: Localized = {
  es: "El compendio no responde. Probá de nuevo en un rato.",
  en: "The compendium isn't responding. Try again in a moment.",
  pt: "O compêndio não está respondendo. Tente de novo daqui a pouco.",
};

/** El modelo no devolvió un personaje usable. Lo usan la ruta de generación y el cliente (evento `error`). */
export const GENERATION_FAILED: Localized = {
  es: "No se pudo generar el personaje. Probá de nuevo.",
  en: "The character couldn't be generated. Please try again.",
  pt: "Não foi possível gerar o personagem. Tente de novo.",
};

export const SIGN_IN_REQUIRED: Localized = {
  es: "Iniciá sesión para guardar y generar personajes.",
  en: "Sign in to save and generate characters.",
  pt: "Entre na sua conta para salvar e gerar personagens.",
};

/** Lo que manda la API con 429 (`apps/api/accounts/deps.py`). */
type DailyLimitDetail = { code: "daily_limit_reached"; limit: number; plan: string; resets_at: string };

function isDailyLimit(detail: unknown): detail is DailyLimitDetail {
  return typeof detail === "object" && detail !== null && (detail as { code?: unknown }).code === "daily_limit_reached";
}

function dailyLimitMessage({ limit, resets_at }: DailyLimitDetail, lang: Locale): string {
  const hours = Math.max(1, Math.ceil((Date.parse(resets_at) - Date.now()) / 3_600_000));
  const messages: Localized = {
    es: `Ya generaste las ${limit} planillas de hoy. Se renueva en ${hours} h; con el plan Pro tenés más.`,
    en: `You've generated today's ${limit} sheets. More in ${hours} h, or upgrade to Pro for a higher limit.`,
    pt: `Você já gerou as ${limit} fichas de hoje. Renova em ${hours} h; com o plano Pro você tem mais.`,
  };
  return translate(messages, lang);
}

/** El retrato no salió. No dice si se devolvió el cupo: la API lo devuelve, pero con un tope por mes. */
export const PORTRAIT_FAILED: Localized = {
  es: "No se pudo dibujar el retrato. Probá de nuevo.",
  en: "The portrait couldn't be drawn. Please try again.",
  pt: "Não foi possível desenhar o retrato. Tente de novo.",
};

/** Lo que manda la API con 429 al pedir un retrato (`apps/api/portraits/routes.py`). */
type PortraitLimitDetail = { code: "monthly_portrait_limit_reached"; limit: number; resets_at: string };

function isPortraitLimit(detail: unknown): detail is PortraitLimitDetail {
  return typeof detail === "object" && detail !== null && (detail as { code?: unknown }).code === "monthly_portrait_limit_reached";
}

function portraitLimitMessage({ limit, resets_at }: PortraitLimitDetail, lang: Locale): string {
  const day = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(resets_at));
  const messages: Localized = {
    es: `Ya usaste los ${limit} retratos de este mes. El cupo se renueva el ${day}.`,
    en: `You've used this month's ${limit} portraits. The allowance renews on ${day}.`,
    pt: `Você já usou os ${limit} retratos deste mês. A cota renova em ${day}.`,
  };
  return translate(messages, lang);
}

/** Traduce una respuesta de error de la API; `fallback` es el mensaje propio de cada acción para los 4xx. */
export async function apiErrorMessage(res: Response, fallback: Localized, lang: Locale): Promise<string> {
  if (res.status === 401) return translate(SIGN_IN_REQUIRED, lang);
  if (res.status === 429) {
    const body = (await res.json().catch(() => null)) as { detail?: unknown } | null;
    if (isDailyLimit(body?.detail)) return dailyLimitMessage(body.detail, lang);
    if (isPortraitLimit(body?.detail)) return portraitLimitMessage(body.detail, lang);
  }
  if (res.status === 502) {
    // El modelo falló (rechazo, JSON inválido): la API ya devolvió el cupo. Se muestra el mensaje de la acción.
    const body = (await res.json().catch(() => null)) as { detail?: { code?: unknown } } | null;
    if (body?.detail?.code === "generation_failed") return translate(fallback, lang);
  }
  if (res.status >= 500) return translate(API_DOWN, lang);
  return translate(fallback, lang);
}
