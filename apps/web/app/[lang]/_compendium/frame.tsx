import { GENERATE_PARAM, href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import Image from "next/image";
import Link from "next/link";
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
          <nav aria-label={dict.header.tomesNav} className="ci-nav flex flex-wrap items-center gap-x-6">
            {TOMES.map((t) => (
              <Link key={t.id} href={href(locale, `/${t.id}`)} className={buttonVariants({ variant: "nav", size: "inline" })}>
                {dict.tomes[t.id].name}
              </Link>
            ))}
          </nav>
          {/* Primero los links de texto, después los botones; la acción principal cierra la fila. */}
          <div className="ci-header__actions">
            <Link href={href(locale, "/arcana")} className={buttonVariants({ variant: "nav", size: "inline" })}>
              {dict.header.spells}
            </Link>
            <LibraryLink href={href(locale, "/library")} label={dict.header.library} />
            <LanguageSwitcher locale={locale} label={dict.header.language} />
            <AccountLink href={href(locale, "/sign-in")} signInLabel={dict.header.signIn} accountLabel={dict.header.account} />
            <Link href={`${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`} className={buttonVariants()}>
              {dict.header.createCharacter}
            </Link>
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

/**
 * Los tomos como el índice de un libro: una fila por tomo, con su ícono, el nombre, la línea de puntos y de qué trata.
 * Toda la fila es el link. El `<ol>` va sin números: el orden es el del menú, no una secuencia.
 */
export async function TomeIndex({ tomes, labelledBy }: { tomes: Tome[]; labelledBy: string }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <ol aria-labelledby={labelledBy} className="ci-index">
      {tomes.map((tome) => {
        const text = dict.tomes[tome.id];
        return (
          <li key={tome.id}>
            <Link href={href(locale, `/${tome.id}`)} className="ci-index__row">
              <span className="ci-index__icon">{tome.icon}</span>
              <span className="ci-index__name">{text.name}</span>
              <span aria-hidden="true" className="ci-index__leader" />
              <span className="ci-index__about">{text.description}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** Tarjeta grande del tomo principal, con sus dos acciones. */
export async function FeaturedTomeCard({ tome }: { tome: Tome }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const text = dict.tomes[tome.id];
  const path = href(locale, `/${tome.id}`);
  return (
    <Card className="ci-tome-featured h-full px-[clamp(24px,3.5vw,44px)] py-9">
      <div className="flex h-full flex-col gap-6">
        <span className="block size-24 shrink-0 text-ink">{tome.icon}</span>
        <CardHeader className="min-w-0 flex-1">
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
