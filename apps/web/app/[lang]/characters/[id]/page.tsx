import { Character } from "@repo/rules";
import { href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSavedCharacter, getSimilarCharacters } from "../../../../lib/library";
import { getDictionary, getLocale } from "../../dictionaries";
import { Characters } from "../characters";
import { SimilarCharacters } from "../similar-characters";

/** Un uuid: cualquier otra cosa es 404 sin preguntarle a la API. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/[lang]/characters/[id]">): Promise<Metadata> {
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  const result = UUID.test(id) ? await getSavedCharacter(id, locale) : null;
  // Es del usuario: no se indexa.
  return { title: result?.ok ? result.data.name : undefined, robots: { index: false } };
}

/**
 * Un personaje guardado, abierto en la hoja para seguir editándolo. "Guardar" lo reemplaza (no crea otro). La hoja
 * se calcula acá, en el servidor; el navegador recibe los valores ya listos.
 */
export default async function SavedCharacterPage({ params }: PageProps<"/[lang]/characters/[id]">) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  if (!UUID.test(id)) notFound();

  // Los parecidos en paralelo: no son críticos, si fallan la tira no aparece.
  const [result, similar] = await Promise.all([getSavedCharacter(id, locale), getSimilarCharacters(id)]);
  if (!result.ok) {
    if (result.reason === "signed-out") redirect(href(locale, "/sign-in"));
    if (result.reason === "not-found") notFound();
    // La API o la base no respondieron (Neon puede estar despertando).
    return (
      <main className="ci-container pt-14">
        <Card surface="wash">
          <CardContent className="px-[clamp(20px,4.5vw,56px)] py-10">
            <p role="alert" className="m-0 text-[19px]">
              {dict.library.apiDown}
            </p>
            <Link href={href(locale, `/characters/${id}`)} className={buttonVariants({ variant: "outline" })}>
              {dict.library.retry}
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { payload, catalog } = result.data;
  const character = Character.fromPayload(payload);
  // El catálogo viaja también al cliente: al guardar, los nombres de la hoja vuelven a ser ids.
  const saved = {
    id: result.data.id,
    values: character.toSheetValues({ catalog, locale }),
    summary: character.summary(locale),
    catalog,
    name: result.data.name,
    portrait: result.data.portrait,
  };
  // Leer el personaje ya pidió sesión.
  return (
    <>
      <Characters locale={locale} dict={dict.characters} cardsDict={dict.cards} siteName={dict.site.name} signedIn saved={saved} />
      <SimilarCharacters
        characters={similar.ok ? similar.data : []}
        locale={locale}
        dict={dict.characters.similar}
        libraryDict={dict.library}
      />
    </>
  );
}
