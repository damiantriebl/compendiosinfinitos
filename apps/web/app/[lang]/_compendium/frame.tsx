import { GENERATE_PARAM, href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import Image from "next/image";
import Link from "next/link";
import { getDictionary, getLocale } from "../dictionaries";
import { AccountLink } from "./account-link";
import { Waves } from "./decorations";
import { LanguageSwitcher } from "./language-switcher";
import { NavLinks, type NavItem } from "./nav-links";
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

/**
 * Marca grande de la cabecera: el infinito con la pluma, una regla vertical y el título dibujado (`compendioTItulo.webp`,
 * «Compendios» chico entre rombos e «Infinitos» grande). El nombre accesible va en el link.
 */
async function HeaderBrand() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <Link href={href(locale)} aria-label={dict.site.name} className="ci-masthead__brand">
      <Image src="/logo-infinito.svg" alt="" width={180} height={79} preload className="ci-masthead__logo" />
      <span aria-hidden="true" className="ci-masthead__rule" />
      <Image src="/compendioTItulo.webp" alt="" width={2172} height={724} preload className="ci-masthead__name" />
    </Link>
  );
}

/** Tomos del menú: Herbolario y Conjuros viven dentro de Arcana, así que no van sueltos. */
const NAV_TOMES = TOMES.filter((t) => t.id !== "herbarium");

export async function Header() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const items: NavItem[] = [
    ...NAV_TOMES.map((t) => ({ href: href(locale, `/${t.id}`), label: dict.tomes[t.id].name })),
    { href: href(locale, "/library"), label: dict.header.library, signedInOnly: true },
  ];
  return (
    <header className="ci-masthead relative z-2 mb-14">
      <div className="ci-container ci-masthead__top">
        <HeaderBrand />
        <div className="ci-header__actions">
          <LanguageSwitcher locale={locale} label={dict.header.language} />
          <AccountLink href={href(locale, "/sign-in")} signInLabel={dict.header.signIn} accountLabel={dict.header.account} />
          <Link href={`${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`} className={buttonVariants()}>
            {dict.header.createCharacter}
          </Link>
        </div>
      </div>
      {/* Las reglas dobles van de borde a borde de la página; los links, en el ancho del contenido. */}
      <nav aria-label={dict.header.tomesNav} className="ci-nav">
        <div className="ci-container ci-nav__links">
          <NavLinks items={items} />
        </div>
      </nav>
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
