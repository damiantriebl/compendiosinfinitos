import { hasGenerateParam } from "@repo/i18n";
import type { Metadata } from "next";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { getSessionUser } from "../../../lib/auth/server";
import { Characters } from "./characters";

/** Si Neon Auth no responde se trata como sin sesión: la hoja anda igual y «+ Crear» invita a ingresar. */
const sessionUser = () => getSessionUser().catch(() => null);

export async function generateMetadata(): Promise<Metadata> {
  const { characters } = await getDictionary();
  return pageMetadata("/characters", { title: characters.title, description: characters.description });
}

/**
 * `?generar` (o `?generate`, `?gerar`) abre el generador apenas carga la página (lo usa el botón de la
 * portada).
 */
export default async function CharactersPage({ searchParams }: PageProps<"/[lang]/characters">) {
  const [search, locale, dict, user] = await Promise.all([searchParams, getLocale(), getDictionary(), sessionUser()]);
  return (
    <Characters
      initialOpen={hasGenerateParam(search)}
      locale={locale}
      dict={dict.characters}
      cardsDict={dict.cards}
      siteName={dict.site.name}
      signedIn={user !== null}
    />
  );
}
