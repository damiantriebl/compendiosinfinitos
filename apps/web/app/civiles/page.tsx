import type { Metadata } from "next";
import { Civiles } from "./Civiles";

export const metadata: Metadata = {
  title: "Civiles",
  description: "Generá civiles para tu mesa de rol, con su hoja de personaje completa.",
};

type Props = { searchParams: Promise<{ generar?: string | string[] }> };

/** `/civiles?generar` abre el generador apenas carga la página (lo usa el botón de la portada). */
export default async function PaginaCiviles({ searchParams }: Props) {
  const { generar } = await searchParams;
  return <Civiles abiertoInicial={generar !== undefined} />;
}
