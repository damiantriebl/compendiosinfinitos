import { href, readEditParam } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { parseCardParam } from "../../../lib/cards";
import { listLibrary } from "../../../lib/library";
import { TomeHero } from "../_compendium/tome-page";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { readCard } from "./actions";
import type { CardRequest } from "./card-editor";
import { ArcanaShelf, type FeatItem, type SpellItem } from "./shelf";

/** Cuántas tarjetas de cada tipo se muestran: el máximo que da `/biblioteca` de una vez. */
const SHOWN = 100;

export async function generateMetadata(): Promise<Metadata> {
  const { tomes } = await getDictionary();
  return pageMetadata("/arcana", { title: tomes.arcana.name, description: tomes.arcana.description });
}

/**
 * Arcana: los conjuros y dotes que escribió el usuario (`docs/specs/user-cards.md`). Sin sesión, la presentación del
 * tomo y una invitación a ingresar. `?editar=spell-1000003` abre esa tarjeta (lo usa la biblioteca).
 */
export default async function ArcanaPage({ searchParams }: PageProps<"/[lang]/arcana">) {
  const [search, locale, dict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  const cards = dict.cards;
  const [spells, feats] = await Promise.all([listLibrary(SHOWN, "spell"), listLibrary(SHOWN, "feat")]);
  const signedOut = [spells, feats].some((r) => !r.ok && r.reason === "signed-out");

  let body;
  if (signedOut) {
    body = (
      <Card surface="wash">
        <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
          <h2 className="display ci-h2">{cards.signInTitle}</h2>
          <p className="m-0 max-w-[52ch] text-[19px]">{cards.signInText}</p>
          <Link href={href(locale, "/sign-in")} className={buttonVariants({ size: "lg" })}>
            {cards.signIn}
          </Link>
        </CardContent>
      </Card>
    );
  } else if (!spells.ok || !feats.ok) {
    body = (
      <Card surface="wash">
        <CardContent className="px-[clamp(20px,4.5vw,56px)] py-10">
          <p role="alert" className="m-0 text-[19px]">
            {dict.library.apiDown}
          </p>
          <Link href={href(locale, "/arcana")} className={buttonVariants({ variant: "outline" })}>
            {dict.library.retry}
          </Link>
        </CardContent>
      </Card>
    );
  } else {
    // Solo se abre una tarjeta propia: las de la SRD no se editan.
    const wanted = parseCardParam(readEditParam(search));
    const card = wanted ? await readCard(wanted.kind, wanted.id, locale) : null;
    const initial = wanted && card?.mine ? ({ kind: wanted.kind, card } as CardRequest) : null;
    body = (
      <ArcanaShelf
        spells={spells.data as SpellItem[]}
        feats={feats.data as FeatItem[]}
        shown={SHOWN}
        initial={initial}
        locale={locale}
        dict={cards}
      />
    );
  }

  return (
    <main>
      <TomeHero id="arcana" lede={cards.lede} />
      <div className="ci-container mt-9">{body}</div>
    </main>
  );
}
