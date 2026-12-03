"use client";

import type { Locale } from "@repo/i18n";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { useActionState, useEffect } from "react";
import type { Dictionary } from "../dictionaries";
import { authenticate, signOut, type AuthFormState } from "./actions";

/** Con éxito, recarga completa en la página de destino (ver `AuthFormState`). */
function useFullReloadOnSuccess(state: AuthFormState) {
  useEffect(() => {
    if (state && "redirectTo" in state) window.location.assign(state.redirectTo);
  }, [state]);
}

/** Un solo formulario para ingresar o crear la cuenta: el botón que se toca decide (`intent`). */
export function SignInForm({ locale, text }: { locale: Locale; text: Dictionary["signIn"] }) {
  const [state, action, pending] = useActionState(authenticate, null);
  useFullReloadOnSuccess(state);
  const failed = state && "error" in state ? state : null;

  return (
    <form action={action} className="mt-6 flex max-w-[44ch] flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">{text.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={failed?.email} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">{text.password}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          minLength={8}
          required
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="m-0 text-sm text-ink-soft">
          {text.passwordHint}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">{text.name}</Label>
        <Input id="name" name="name" type="text" autoComplete="name" maxLength={80} />
      </div>

      {failed && (
        <p role="alert" className="m-0 text-oxblood">
          {failed.error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="sign-in" disabled={pending}>
          {pending || (state && "redirectTo" in state) ? text.pending : text.submit}
        </Button>
        <Button type="submit" name="intent" value="sign-up" variant="outline" disabled={pending}>
          {text.signUp}
        </Button>
      </div>
    </form>
  );
}

/** Botón de cerrar sesión (con sesión iniciada, en la misma página). */
export function SignOutForm({ locale, label }: { locale: Locale; label: string }) {
  const [state, action, pending] = useActionState(signOut, null);
  useFullReloadOnSuccess(state);
  return (
    <form action={action}>
      <input type="hidden" name="locale" value={locale} />
      <Button type="submit" variant="outline" disabled={pending}>
        {label}
      </Button>
    </form>
  );
}
