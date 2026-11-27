import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Ingresar" };

/** Todavía no hay cuentas: la página existe para que el botón de la cabecera no lleve a un 404. */
export default function Ingresar() {
  return (
    <main className="ci-contenedor pt-14">
      <Card superficie="aguada" className="mt-9">
        <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
          <h1 className="display ci-h2">Ingresar</h1>
          <p className="ficha-texto max-w-[52ch]">
            Las cuentas todavía están en preparación. Pronto vas a poder ingresar para guardar tus personajes y tus tomos.
          </p>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Volver al compendio
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
