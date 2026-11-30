import { hasGenerateParam } from "@repo/i18n";
import type { Metadata } from "next";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { Characters } from "./characters";

export async function generateMetadata(): Promise<Metadata> {
  const { characters } = await getDictionary();
  return pageMetadata("/characters", { title: characters.title, description: characters.description });
}

/**
 * `?generar` (o `?generate`, `?gerar`) abre el generador apenas carga la página (lo usa el botón de la
 * portada).
 */
export default async function CharactersPage({ searchParams }: PageProps<"/[lang]/characters">) {
  const [search, locale, dict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  return <Characters initialOpen={hasGenerateParam(search)} locale={locale} dict={dict.characters} />;
}
