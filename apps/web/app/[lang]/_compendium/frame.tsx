import { GENERATE_PARAM, href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { getDictionary, getLocale } from "../dictionaries";
import { AccountLink } from "./account-link";
import { Waves } from "./decorations";
import { HeaderBar } from "./header-bar";
import { LanguageSwitcher } from "./language-switcher";
import { LibraryLink } from "./library-link";
import { TOMES, type Tome } from "./tomes";

async function Brand({ size }: { size: "large" | "small" }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const width = size === "large" ? 56 : 44;
  return (
    <Link href={href(locale)} className="ci-brand inline-flex min-h-11 items-center gap-3 text-ink no-underline">
      <Image src="/logo-infinito.svg" alt="" width={width} height={Math.round((width * 654) / 1495)} priority={size === "large"} />
      <span className={size === "small" ? "ci-brand__name text-base" : "ci-brand__name"}>{dict.site.name}</span>
    </Link>
  );
}

export async function Header() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <header className="ci-container relative z-2 mt-7">
      <div className="relative isolate">
        <div aria-hidden="true" className="surface-torn -z-10" />
        <HeaderBar>
          <Brand size="large" />
          <nav aria-label={dict.header.tomesNav} className="ci-nav flex flex-wrap items-center gap-x-4.5">
            {TOMES.map((t) => (
              <Link key={t.id} href={href(locale, `/${t.id}`)} className={buttonVariants({ variant: "nav", size: "inline" })}>
                {dict.tomes[t.id].name}
              </Link>
            ))}
          </nav>
          <div className="ci-header__actions">
            <LanguageSwitcher locale={locale} label={dict.header.language} />
            <Link href={`${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`} className={buttonVariants()}>
              {dict.header.createCharacter}
            </Link>
            <LibraryLink href={href(locale, "/library")} label={dict.header.library} />
            <AccountLink href={href(locale, "/sign-in")} signInLabel={dict.header.signIn} accountLabel={dict.header.account} />
          </div>
        </HeaderBar>
      </div>
    </header>
  );
}

export async function Footer() {
  const dict = await getDictionary();
  return (
    <footer className="relative z-1 mt-auto pt-24">
      <Waves className="block h-45 w-full" />
      <div className="ci-container ci-footer__row">
        <Brand size="small" />
        <a href="#" className={buttonVariants({ variant: "link", size: "inline", className: "text-ink hover:text-oxblood" })}>
          {dict.footer.backToTop}
        </a>
      </div>
      {/* Atribución que exige la licencia de la SRD (CC-BY-4.0): conjuros, dotes y reglas salen de ahí. */}
      <p className="ci-container m-0 pb-10 text-[14px] text-ink-soft">
        {dict.footer.srd}{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener" target="_blank" className="text-ink-soft underline hover:text-oxblood">
          CC-BY-4.0
        </a>
        . {dict.footer.notAffiliated}
      </p>
    </footer>
  );
}

export async function TomeCard({ tome }: { tome: Tome }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const text = dict.tomes[tome.id];
  return (
    <Link href={href(locale, `/${tome.id}`)} className="ci-tome block text-ink no-underline" style={{ "--tilt": tome.tilt } as CSSProperties}>
      <Card className="min-h-70 px-7 pt-8 pb-6.5">
        <CardHeader className="flex-1">
          <span className="block size-14 text-ink">{tome.icon}</span>
          <CardTitle>{text.name}</CardTitle>
          <CardDescription>{text.description}</CardDescription>
        </CardHeader>
        <CardFooter className="pt-2.5">
          {/* Dentro de un link no puede haber otro link: es un span con la misma forma. */}
          <span className={buttonVariants({ variant: "link", size: "inline", className: "min-h-0" })}>{dict.tomes.openTome}</span>
        </CardFooter>
      </Card>
    </Link>
  );
}

/** Tarjeta grande del tomo principal, a todo el ancho y con sus dos acciones. */
export async function FeaturedTomeCard({ tome }: { tome: Tome }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const text = dict.tomes[tome.id];
  const path = href(locale, `/${tome.id}`);
  return (
    <Card className="mt-9 px-[clamp(24px,4.5vw,56px)] py-10">
      <div className="flex flex-wrap items-center gap-x-12 gap-y-6">
        <span className="block size-24 shrink-0 text-ink">{tome.icon}</span>
        <CardHeader className="min-w-0 flex-[1_1_360px]">
          <span className="eyebrow text-oxblood">{dict.tomes.featured}</span>
          <CardTitle className="text-[clamp(40px,5vw,60px)] uppercase">
            <Link href={path} className="text-ink no-underline hover:text-oxblood">
              {text.name}
            </Link>
          </CardTitle>
          <CardDescription className="max-w-[48ch] text-[21px]">{text.contents}</CardDescription>
        </CardHeader>
        <CardFooter className="mt-0 flex-[0_1_auto]">
          <Link href={`${path}?${GENERATE_PARAM[locale]}`} className={buttonVariants({ size: "lg" })}>
            {dict.tomes.generateWithAi}
          </Link>
          <Link href={path} className={buttonVariants({ variant: "outline", size: "lg" })}>
            {dict.tomes.blankSheet}
          </Link>
        </CardFooter>
      </div>
    </Card>
  );
}
