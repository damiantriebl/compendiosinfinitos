import { href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { getAccount, hoursUntil } from "../../../lib/account";
import { getSessionUser } from "../../../lib/auth/server";
import { fill } from "../_compendium/fill";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { SignInForm, SignOutForm } from "./sign-in-form";

export async function generateMetadata(): Promise<Metadata> {
  const { signIn } = await getDictionary();
  return pageMetadata("/sign-in", { title: signIn.title, description: signIn.description });
}

/** Ingresar o crear la cuenta (Neon Auth, email y contraseña). Con sesión, muestra quién es y cómo salir. */
export default async function SignInPage() {
  const [locale, { signIn }] = await Promise.all([getLocale(), getDictionary()]);
  const user = await getSessionUser();
  // Sin sesión no se pide; si la API no responde, la página sigue sin el cupo.
  const account = user ? await getAccount() : null;

  return (
    <main className="ci-container pt-14">
      <Card surface="wash" className="mt-9">
        <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
          <h1 className="display ci-h2">{signIn.title}</h1>
          {user ? (
            <>
              <p className="typed max-w-[52ch]">
                {signIn.signedInAs} {user.name || user.email}
              </p>
              {account?.ok && (
                <p className="max-w-[52ch]">
                  {signIn.plan}: {signIn.planNames[account.data.plan]}.{" "}
                  {account.data.daily_limit === null || account.data.remaining_today === null
                    ? fill(signIn.quotaUnlimited, { used: account.data.used_today })
                    : fill(signIn.quota, {
                        used: account.data.used_today,
                        limit: account.data.daily_limit,
                        remaining: account.data.remaining_today,
                        hours: hoursUntil(account.data.resets_at),
                      })}
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <SignOutForm locale={locale} label={signIn.signOut} />
                <Link href={href(locale)} className={buttonVariants({ variant: "link" })}>
                  {signIn.back}
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="typed max-w-[52ch]">{signIn.text}</p>
              <SignInForm locale={locale} text={signIn} />
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
