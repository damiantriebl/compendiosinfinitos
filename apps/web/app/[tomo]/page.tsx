import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Separator } from "@repo/ui/components/separator";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ondas } from "../_compendio/FiltrosPergamino";
import { TOMOS_CON_PAGINA } from "../_compendio/tomos";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOMOS_CON_PAGINA.map((t) => ({ tomo: t.slug }));
}

type Props = { params: Promise<{ tomo: string }> };

function buscarTomo(slug: string) {
  return TOMOS_CON_PAGINA.find((t) => t.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tomo = buscarTomo((await params).tomo);
  return tomo ? { title: tomo.nombre, description: tomo.descripcion } : {};
}

export default async function PaginaTomo({ params }: Props) {
  const tomo = buscarTomo((await params).tomo);
  if (!tomo) notFound();

  return (
    <main>
      <section className="relative z-1 mt-6">
        <Ondas style={{ bottom: 0, height: 160 }} />
        <div className="ci-contenedor flex flex-col items-start gap-4.5 pt-14 pb-27.5">
          <span className="rotulo text-tinta-suave">Tomo</span>
          <div className="flex flex-wrap items-center gap-5">
            <span className="block size-18">{tomo.icono}</span>
            <h1 className="display ci-portada__titulo uppercase">{tomo.nombre}</h1>
          </div>
          <Separator className="max-w-140" />
          <p className="ci-portada__bajada">{tomo.descripcion}</p>
        </div>
      </section>

      <section className="ci-contenedor">
        <Card superficie="aguada" className="mt-9">
          <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
            <h2 className="display ci-h2">En preparación</h2>
            <p className="ficha-texto max-w-[52ch]">
              Este tomo todavía se está escribiendo. Acá vas a poder crear y guardar: {tomo.contenido.toLowerCase()}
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
