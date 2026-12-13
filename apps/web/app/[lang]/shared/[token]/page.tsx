import { GENERATE_PARAM, href } from "@repo/i18n";
import { Character } from "@repo/rules";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSharedItem } from "../../../../lib/library";
import { sharedPortraitUrl } from "../../../../lib/portraits";
import { fill } from "../../_compendium/fill";
import { SheetPortrait } from "../../_compendium/sheet-portrait";
import { getDictionary, getLocale } from "../../dictionaries";
import { SharedSheet } from "./shared-sheet";

export async function generateMetadata({ params }: PageProps<"/[lang]/shared/[token]">): Promise<Metadata> {
  const [{ token }, locale, { shared }] = await Promise.all([params, getLocale(), getDictionary()]);
  const result = await getSharedItem(token, locale);
  // Link no listado: que no aparezca en buscadores.
  return { title: result.ok ? result.data.title : undefined, description: shared.description, robots: { index: false, follow: false } };
}

/**
 * Lo que ve quien recibe un link compartido: la hoja en solo lectura, sin cuenta. Si el dueño dejó de compartir o lo
 * borró, 404.
 */
export default async function SharedPage({ params }: PageProps<"/[lang]/shared/[token]">) {
  const [{ token }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const result = await getSharedItem(token, locale);
  if (!result.ok) {
    if (result.reason === "unavailable") {
      return (
        <main className="ci-container pt-14">
          <Card surface="wash">
            <CardContent className="px-[clamp(20px,4.5vw,56px)] py-10">
              <p role="alert" className="m-0 text-[19px]">
                {dict.library.apiDown}
              </p>
              <Link href={href(locale, `/shared/${token}`)} className={buttonVariants({ variant: "outline" })}>
                {dict.library.retry}
              </Link>
            </CardContent>
          </Card>
        </main>
      );
    }
    // Sin sesión también se puede ver: "signed-out" no debería pasar, se trata como inexistente.
    notFound();
  }

  const character = Character.fromPayload(result.data.payload);
  return (
    <>
      <div className="ci-container flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-12 pb-8">
        <div className="flex max-w-[60ch] flex-col items-start gap-3">
          <h1 className="display ci-h2">{result.data.title}</h1>
          <p className="typed-label m-0 text-oxblood">{character.summary(locale)}</p>
          <p className="m-0 text-ink-soft">{dict.shared.readOnly}</p>
        </div>
        <Link href={`${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`} className={buttonVariants({ size: "lg" })}>
          {dict.shared.cta}
        </Link>
      </div>
      <main className="ci-container ci-sheet-stage pb-6">
        <SharedSheet
          token={token}
          values={character.toSheetValues({ catalog: result.data.catalog, locale })}
          catalog={result.data.catalog}
          locale={locale}
          dict={dict.cards}
          pointBuyDict={dict.characters.pointBuy}
          // El retrato, si el dueño lo pidió: quien visita lo ve en la hoja, pero no puede generar uno.
          portrait={
            result.data.portrait?.status === "ready" && (
              <SheetPortrait
                src={sharedPortraitUrl(token)}
                alt={fill(dict.characters.portrait.alt, { name: result.data.title })}
                labels={{
                  open: dict.characters.portrait.zoom,
                  zoomIn: dict.characters.portrait.zoomIn,
                  zoomOut: dict.characters.portrait.zoomOut,
                  close: dict.characters.portrait.close,
                }}
                watermark={dict.site.name}
              />
            )
          }
        />
      </main>
    </>
  );
}
