import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Waves } from "./decorations";
import { TOMES, type Tome } from "./tomes";

function Brand({ size }: { size: "large" | "small" }) {
  const width = size === "large" ? 56 : 44;
  return (
    <Link href="/" className="ci-brand inline-flex min-h-11 items-center gap-3 text-ink no-underline">
      <Image src="/logo-infinito.svg" alt="" width={width} height={Math.round((width * 654) / 1495)} priority={size === "large"} />
      <span className={size === "small" ? "ci-brand__name text-base" : "ci-brand__name"}>Compendios Infinitos</span>
    </Link>
  );
}

export function Header() {
  return (
    <header className="ci-container relative z-2 mt-7">
      <div className="relative isolate">
        <div aria-hidden="true" className="surface-torn -z-10" />
        <div className="ci-header__bar">
          <Brand size="large" />
          <nav aria-label="Los tomos" className="ci-nav flex flex-wrap items-center gap-x-4.5">
            {TOMES.map((t) => (
              <Link key={t.slug} href={t.href} className={buttonVariants({ variant: "nav", size: "inline" })}>
                {t.name}
              </Link>
            ))}
          </nav>
          <div className="ci-header__actions">
            <Link href="/civiles?generar" className={buttonVariants()}>
              Crear civil
            </Link>
            <Link href="/ingresar" className={buttonVariants({ variant: "outline" })}>
              Ingresar
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="relative z-1 mt-auto pt-24">
      <Waves className="block h-45 w-full" />
      <div className="ci-container ci-footer__row">
        <Brand size="small" />
        <a href="#" className={buttonVariants({ variant: "link", size: "inline", className: "text-ink hover:text-oxblood" })}>
          Volver arriba
        </a>
      </div>
    </footer>
  );
}

export function TomeCard({ tome }: { tome: Tome }) {
  return (
    <Link href={tome.href} className="ci-tome block text-ink no-underline" style={{ "--tilt": tome.tilt } as CSSProperties}>
      <Card className="min-h-70 px-7 pt-8 pb-6.5">
        <CardHeader className="flex-1">
          <span className="block size-14 text-ink">{tome.icon}</span>
          <CardTitle>{tome.name}</CardTitle>
          <CardDescription>{tome.description}</CardDescription>
        </CardHeader>
        <CardFooter className="pt-2.5">
          {/* Dentro de un link no puede haber otro link: es un span con la misma forma. */}
          <span className={buttonVariants({ variant: "link", size: "inline", className: "min-h-0" })}>Abrir tomo</span>
        </CardFooter>
      </Card>
    </Link>
  );
}

/** Tarjeta grande del tomo principal, a todo el ancho y con sus dos acciones. */
export function FeaturedTomeCard({ tome }: { tome: Tome }) {
  return (
    <Card className="mt-9 px-[clamp(24px,4.5vw,56px)] py-10">
      <div className="flex flex-wrap items-center gap-x-12 gap-y-6">
        <span className="block size-24 shrink-0 text-ink">{tome.icon}</span>
        <CardHeader className="min-w-0 flex-[1_1_360px]">
          <span className="eyebrow text-oxblood">Tomo principal</span>
          <CardTitle className="text-[clamp(40px,5vw,60px)] uppercase">
            <Link href={tome.href} className="text-ink no-underline hover:text-oxblood">
              {tome.name}
            </Link>
          </CardTitle>
          <CardDescription className="max-w-[48ch] text-[21px]">{tome.contents}</CardDescription>
        </CardHeader>
        <CardFooter className="mt-0 flex-[0_1_auto]">
          <Link href={`${tome.href}?generar`} className={buttonVariants({ size: "lg" })}>
            Generar con IA
          </Link>
          <Link href={tome.href} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Hoja en blanco
          </Link>
        </CardFooter>
      </div>
    </Card>
  );
}
