import { hasGenerateParam } from "@repo/i18n";
import type { Metadata } from "next";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { Civilians } from "./civilians";

export async function generateMetadata(): Promise<Metadata> {
  const { civilians } = await getDictionary();
  return pageMetadata("/civilians", { title: civilians.title, description: civilians.description });
}

/**
 * `?generar` (o `?generate`, `?gerar`) abre el generador apenas carga la página (lo usa el botón de la
 * portada).
 */
export default async function CiviliansPage({ searchParams }: PageProps<"/[lang]/civilians">) {
  const [search, locale, dict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  return <Civilians initialOpen={hasGenerateParam(search)} locale={locale} dict={dict.civilians} />;
}
