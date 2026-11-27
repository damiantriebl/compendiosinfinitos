import type { Metadata } from "next";
import { Civilians } from "./civilians";

export const metadata: Metadata = {
  title: "Civiles",
  description: "Generá civiles para tu mesa de rol, con su hoja de personaje completa.",
};

type Props = { searchParams: Promise<{ generar?: string | string[] }> };

/** `/civiles?generar` abre el generador apenas carga la página (lo usa el botón de la portada). */
export default async function CiviliansPage({ searchParams }: Props) {
  const { generar: generate } = await searchParams;
  return <Civilians initialOpen={generate !== undefined} />;
}
