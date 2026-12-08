import { href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Separator } from "@repo/ui/components/separator";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { Waves } from "./decorations";
import { TOMES, TOMES_WITH_GENERIC_PAGE, type Tome } from "./tomes";

/*
 * Página "en preparación" de los tomos que todavía no tienen contenido propio. Cada tomo tiene su carpeta
 * estática (`app/[lang]/forge/page.tsx`…) que reexporta esto con su id. No se usa un segmento dinámico
 * `[tome]` a propósito: con rutas traducidas, el router de Next confunde `/es/ingresar` con `/es/[tome]`
 * al precargar (la URL no coincide con la carpeta, la reescribe el proxy) y pide un tomo que no existe.
 */

function findTome(id: Tome["id"]) {
  const tome = TOMES_WITH_GENERIC_PAGE.find((t) => t.id === id);
  if (!tome) notFound();
  return tome;
}

export function tomeMetadata(id: Tome["id"]) {
  return async (): Promise<Metadata> => {
    const tome = findTome(id);
    const text = (await getDictionary()).tomes[tome.id];
    return pageMetadata(`/${tome.id}`, { title: text.name, description: text.description });
  };
}

/**
 * Encabezado de un tomo sobre las olas: ícono, nombre y bajada (por defecto, la descripción del tomo). Con `aside`
 * (el selector de secciones de Arcana), en pantallas anchas va a la derecha, centrado en vertical; en las angostas,
 * debajo de la bajada. `below` va debajo de todo, a todo el ancho y antes de las olas: la fila de pestañas de la Forja
 * (`TomeTabs` en su forma `row`).
 */
export async function TomeHero({ id, lede, aside, below }: { id: Tome["id"]; lede?: string; aside?: ReactNode; below?: ReactNode }) {
  const tome = TOMES.find((t) => t.id === id);
  if (!tome) notFound();
  const dict = await getDictionary();
  const text = dict.tomes[tome.id];
  const intro = (
    <>
      <span className="eyebrow text-ink-soft">{dict.tome.eyebrow}</span>
      <div className="flex flex-wrap items-center gap-5">
        <span className="block size-18">{tome.icon}</span>
        <h1 className="display ci-hero__title uppercase">{text.name}</h1>
      </div>
      <Separator className="max-w-140" />
      <p className="ci-hero__lede">{lede ?? text.description}</p>
    </>
  );
  return (
    <section className="relative z-1 mt-6">
      <Waves style={{ bottom: 0, height: 160 }} />
      {aside ? (
        <div className="ci-container grid items-center gap-x-12 gap-y-8 pt-14 pb-27.5 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex min-w-0 flex-col items-start gap-4.5">{intro}</div>
          {aside}
          {below && <div className="mb-8 min-w-0 lg:col-span-2">{below}</div>}
        </div>
      ) : (
        <div className="ci-container flex flex-col items-start gap-4.5 pt-14 pb-27.5">
          {intro}
          {/* El margen de abajo la deja sobre las olas, no encima: las tarjetas son de papel a medias. */}
          {below && <div className="mt-3.5 mb-8 w-full min-w-0">{below}</div>}
        </div>
      )}
    </section>
  );
}

export async function TomePage({ id }: { id: Tome["id"] }) {
  const tome = findTome(id);
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const text = dict.tomes[tome.id];

  return (
    <main>
      <TomeHero id={tome.id} />

      <section className="ci-container">
        <Card surface="wash" className="mt-9">
          <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
            <h2 className="display ci-h2">{dict.tome.comingSoon}</h2>
            <p className="mono-caps max-w-[52ch]">
              {dict.tome.comingSoonText} {text.contents.charAt(0).toLocaleLowerCase(locale) + text.contents.slice(1)}
            </p>
            <Link href={`${href(locale)}#tomes`} className={buttonVariants({ variant: "outline" })}>
              {dict.tome.back}
            </Link>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
