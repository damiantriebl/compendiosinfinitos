import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Separator } from "@repo/ui/components/separator";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Waves } from "../_compendium/decorations";
import { TOMES_WITH_GENERIC_PAGE } from "../_compendium/tomes";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOMES_WITH_GENERIC_PAGE.map((t) => ({ tome: t.slug }));
}

type Props = { params: Promise<{ tome: string }> };

function findTome(slug: string) {
  return TOMES_WITH_GENERIC_PAGE.find((t) => t.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tome = findTome((await params).tome);
  return tome ? { title: tome.name, description: tome.description } : {};
}

export default async function TomePage({ params }: Props) {
  const tome = findTome((await params).tome);
  if (!tome) notFound();

  return (
    <main>
      <section className="relative z-1 mt-6">
        <Waves style={{ bottom: 0, height: 160 }} />
        <div className="ci-container flex flex-col items-start gap-4.5 pt-14 pb-27.5">
          <span className="eyebrow text-ink-soft">Tomo</span>
          <div className="flex flex-wrap items-center gap-5">
            <span className="block size-18">{tome.icon}</span>
            <h1 className="display ci-hero__title uppercase">{tome.name}</h1>
          </div>
          <Separator className="max-w-140" />
          <p className="ci-hero__lede">{tome.description}</p>
        </div>
      </section>

      <section className="ci-container">
        <Card surface="wash" className="mt-9">
          <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
            <h2 className="display ci-h2">En preparación</h2>
            <p className="mono-caps max-w-[52ch]">
              Este tomo todavía se está escribiendo. Acá vas a poder crear y guardar: {tome.contents.toLowerCase()}
            </p>
            <Link href="/#tomos" className={buttonVariants({ variant: "outline" })}>
              Volver a los tomos
            </Link>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
