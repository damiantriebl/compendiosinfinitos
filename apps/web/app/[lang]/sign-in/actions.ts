"use server";

import { href, isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { signInWithEmail, signOutSession, signUpWithEmail, type AuthError } from "../../../lib/auth/server";

/**
 * Resultado del formulario. Con éxito no se hace `redirect()`: el cliente navega con una recarga completa
 * (`window.location.assign`), para que no quede en memoria ningún estado de la sesión anterior (el botón de cuenta del
 * header, sin ir más lejos, no se entera de un redirect de Server Action).
 */
export type AuthFormState = { error: string; email: string } | { redirectTo: string } | null;

const MISSING_FIELDS: Localized = {
  es: "Completá el email y la contraseña.",
  en: "Enter your email and password.",
  pt: "Preencha o email e a senha.",
};
const INVALID_CREDENTIALS: Localized = {
  es: "El email o la contraseña no coinciden.",
  en: "Wrong email or password.",
  pt: "O email ou a senha não conferem.",
};
const USER_EXISTS: Localized = {
  es: "Ya hay una cuenta con ese email. Probá con «Ingresar».",
  en: "There's already an account with that email. Try «Sign in».",
  pt: "Já existe uma conta com esse email. Tente «Entrar».",
};
const WEAK_PASSWORD: Localized = {
  es: "La contraseña es muy corta: tiene que tener al menos 8 caracteres.",
  en: "The password is too short: it needs at least 8 characters.",
  pt: "A senha é muito curta: precisa ter pelo menos 8 caracteres.",
};
const AUTH_FAILED: Localized = {
  es: "No pudimos iniciar la sesión. Probá de nuevo en un rato.",
  en: "We couldn't sign you in. Try again in a moment.",
  pt: "Não foi possível entrar. Tente de novo daqui a pouco.",
};

/** Códigos normalizados del SDK de Neon Auth (`error.code`). */
const MESSAGES: Record<string, Localized> = {
  invalid_credentials: INVALID_CREDENTIALS,
  user_already_exists: USER_EXISTS,
  weak_password: WEAK_PASSWORD,
};

function localeOf(formData: FormData): Locale {
  const value = formData.get("locale");
  return typeof value === "string" && isLocale(value) ? value : "es";
}

/**
 * Ingresar o crear la cuenta, según el botón (`intent`). El SDK deja las cookies de sesión en la respuesta, y el
 * cliente vuelve al inicio del compendio.
 */
export async function authenticate(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const lang = localeOf(formData);
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!email || !password) return { error: translate(MISSING_FIELDS, lang), email };

  let error: AuthError | null;
  try {
    error =
      formData.get("intent") === "sign-up"
        ? await signUpWithEmail(email, password, name || email.split("@")[0]!)
        : await signInWithEmail(email, password);
  } catch (cause) {
    console.error("[auth] sign-in failed:", cause);
    return { error: translate(AUTH_FAILED, lang), email };
  }
  if (error) return { error: translate(MESSAGES[error.code ?? ""] ?? AUTH_FAILED, lang), email };

  return { redirectTo: href(lang) };
}

/** Cierra la sesión. El cliente vuelve al inicio con una recarga completa (ver `AuthFormState`). */
export async function signOut(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  await signOutSession();
  return { redirectTo: href(localeOf(formData)) };
}
