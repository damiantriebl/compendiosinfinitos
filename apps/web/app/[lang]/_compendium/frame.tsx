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
      {/* En la cabecera el logo va aparte, en el sello sobre el borde roto. */}
      {size === "small" && <Image src="/logo-infinito.svg" alt="" width={width} height={Math.round((width * 654) / 1495)} />}
      <span className={size === "small" ? "ci-brand__name text-base" : "ci-brand__name"}>{dict.site.name}</span>
    </Link>
  );
}

/** Sello de papel con el logo, montado sobre el borde roto de la cabecera. */
function Seal() {
  return (
    <span aria-hidden="true" className="ci-seal">
      <Image src="/logo-infinito.svg" alt="" width={88} height={38} priority />
    </span>
  );
}

export async function Header() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <header className="relative isolate z-2 mb-14 overflow-x-clip pt-4 pb-6 text-cream">
      <div aria-hidden="true" className="surface-torn surface-torn--bottom -z-10" />
      <div className="ci-container ci-header--dark">
        <Seal />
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
            <Link href={href(locale, "/arcana")} className={buttonVariants({ variant: "nav", size: "inline" })}>
              {dict.header.spells}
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
      <Card className="h-full px-6 py-6">
        <div className="flex items-start gap-5">
          <span className="block size-16 shrink-0 text-ink">{tome.icon}</span>
          <CardHeader className="min-w-0 flex-1">
            <CardTitle className="flex items-baseline justify-between gap-3 text-[clamp(22px,2vw,28px)] uppercase">
              {text.name}
              <span aria-hidden="true" className="ci-tome__arrow">→</span>
            </CardTitle>
            <CardDescription>{text.description}</CardDescription>
            {/* Para lectores de pantalla; a la vista lo dice la flecha. */}
            <span className="sr-only">{dict.tomes.openTome}</span>
          </CardHeader>
        </div>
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
    <Card className="ci-tome-featured h-full px-[clamp(24px,3.5vw,44px)] py-9">
      <div className="flex h-full flex-col gap-6">
        <span className="block size-24 shrink-0 text-ink">{tome.icon}</span>
        <CardHeader className="min-w-0 flex-1">
          <span className="eyebrow text-oxblood">{dict.tomes.featured}</span>
          <CardTitle className="text-[clamp(36px,4vw,52px)] uppercase">
            <Link href={path} className="text-ink no-underline hover:text-oxblood">
              {text.name}
            </Link>
          </CardTitle>
          <CardDescription className="max-w-[40ch] text-[20px]">{text.contents}</CardDescription>
        </CardHeader>
        <CardFooter className="mt-0 flex-wrap">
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
