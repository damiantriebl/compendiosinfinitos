import { href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const { signIn } = await getDictionary();
  return pageMetadata("/sign-in", { title: signIn.title, description: signIn.description });
}

/** Todavía no hay cuentas: la página existe para que el botón de la cabecera no lleve a un 404. */
export default async function SignInPage() {
  const [locale, { signIn }] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <main className="ci-container pt-14">
      <Card surface="wash" className="mt-9">
        <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
          <h1 className="display ci-h2">{signIn.title}</h1>
          <p className="mono-caps max-w-[52ch]">{signIn.text}</p>
          <Link href={href(locale)} className={buttonVariants({ variant: "outline" })}>
            {signIn.back}
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
