import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Ondas } from "./FiltrosPergamino";
import { TOMOS, type Tomo } from "./tomos";

function Marca({ tamano }: { tamano: "grande" | "chica" }) {
  const ancho = tamano === "grande" ? 56 : 44;
  return (
    <Link href="/" className="ci-marca inline-flex min-h-11 items-center gap-3 text-tinta no-underline">
      <Image src="/logo-infinito.svg" alt="" width={ancho} height={Math.round((ancho * 654) / 1495)} priority={tamano === "grande"} />
      <span className={tamano === "chica" ? "ci-marca__nombre text-base" : "ci-marca__nombre"}>Compendios Infinitos</span>
    </Link>
  );
}

export function Cabecera() {
  return (
    <header className="ci-contenedor relative z-2 mt-7">
      <div className="relative isolate">
        <div aria-hidden="true" className="superficie-rasgado -z-10" />
        <div className="ci-cabecera__franja">
          <Marca tamano="grande" />
          <nav aria-label="Los tomos" className="ci-nav flex flex-wrap items-center gap-x-4.5">
            {TOMOS.map((t) => (
              <Link key={t.slug} href={t.href} className={buttonVariants({ variant: "nav", size: "inline" })}>
                {t.nombre}
              </Link>
            ))}
          </nav>
          <div className="ci-cabecera__acciones">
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

export function Pie() {
  return (
    <footer className="relative z-1 mt-auto pt-24">
      <Ondas className="block h-45 w-full" />
      <div className="ci-contenedor ci-pie__fila">
        <Marca tamano="chica" />
        <a href="#" className={buttonVariants({ variant: "link", size: "inline", className: "text-tinta hover:text-acento" })}>
          Volver arriba
        </a>
      </div>
    </footer>
  );
}

export function TarjetaTomo({ tomo }: { tomo: Tomo }) {
  return (
    <Link href={tomo.href} className="ci-tomo block text-tinta no-underline" style={{ "--giro": tomo.giro } as CSSProperties}>
      <Card className="min-h-70 px-7 pt-8 pb-6.5">
        <CardHeader className="flex-1">
          <span className="block size-14 text-tinta">{tomo.icono}</span>
          <CardTitle>{tomo.nombre}</CardTitle>
          <CardDescription>{tomo.descripcion}</CardDescription>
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
export function TarjetaDestacada({ tomo }: { tomo: Tomo }) {
  return (
    <Card className="mt-9 px-[clamp(24px,4.5vw,56px)] py-10">
      <div className="flex flex-wrap items-center gap-x-12 gap-y-6">
        <span className="block size-24 shrink-0 text-tinta">{tomo.icono}</span>
        <CardHeader className="min-w-0 flex-[1_1_360px]">
          <span className="rotulo text-acento">Tomo principal</span>
          <CardTitle className="text-[clamp(40px,5vw,60px)] uppercase">
            <Link href={tomo.href} className="text-tinta no-underline hover:text-acento">
              {tomo.nombre}
            </Link>
          </CardTitle>
          <CardDescription className="max-w-[48ch] text-[21px]">{tomo.contenido}</CardDescription>
        </CardHeader>
        <CardFooter className="mt-0 flex-[0_1_auto]">
          <Link href={`${tomo.href}?generar`} className={buttonVariants({ size: "lg" })}>
            Generar con IA
          </Link>
          <Link href={tomo.href} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Hoja en blanco
          </Link>
        </CardFooter>
      </div>
    </Card>
  );
}
