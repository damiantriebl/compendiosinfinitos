import { GENERATE_PARAM, HTML_LANG, VIEW_PARAM, href, type Locale } from "@repo/i18n";
import { CLASSES, SPECIES } from "@repo/rules";
import { buttonVariants } from "@repo/ui/components/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@repo/ui/components/card";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cardParam, unknownKind } from "../../../lib/cards";
import { forgeTabPath } from "../../../lib/forge";
import { KIND_ROUTES, listLibrary, type CharacterDetails, type LibraryItem, type LibraryKind } from "../../../lib/library";
import { portraitUrl } from "../../../lib/portraits";
import { TOMES, type TomeId } from "../_compendium/tomes";
import { getDictionary, getLocale, pageMetadata, type Dictionary } from "../dictionaries";
import { itemKind } from "../forge/forge-format";
import { ItemActions } from "./item-actions";

/** De a cuántas se muestran. "Ver más" suma otra tanda (`?n=`), hasta el máximo de la API (100). */
const PAGE_SIZE = 24;
const MAX_SHOWN = 96;

export async function generateMetadata(): Promise<Metadata> {
  const { library } = await getDictionary();
  // Es privada: cada usuario ve la suya.
  return { ...(await pageMetadata("/library", { title: library.title, description: library.description })), robots: { index: false } };
}

/** "Enana · Guerrera, nivel 3" o "Elfo · Mago / Pícaro, nivel 7", con los nombres en el idioma de la página. */
function describeCharacter({ species, class_ids, level }: CharacterDetails, locale: Locale, dict: Dictionary["library"]) {
  const speciesName = SPECIES[species as keyof typeof SPECIES]?.name[locale] ?? species;
  const classNames = class_ids.map((c) => CLASSES[c as keyof typeof CLASSES]?.name[locale] ?? c).join(" / ");
  return `${speciesName} · ${classNames}, ${dict.level.replace("{n}", String(level))}`;
}

/**
 * Una línea bajo el título: especie y clases, nivel y escuela de un conjuro, categoría de una dote o del herbolario, o
 * qué es un objeto de la Forja («Arma marcial cuerpo a cuerpo»).
 */
function describeItem(item: LibraryItem, locale: Locale, dict: Dictionary) {
  const cards = dict.cards;
  switch (item.kind) {
    case "character":
      return describeCharacter(item.details, locale, dict.library);
    case "spell": {
      const { level, school } = item.details;
      const levelText = level === 0 ? cards.cantrip : cards.levelN.replace("{n}", String(level));
      return `${levelText} · ${cards.schools[school as keyof typeof cards.schools] ?? school}`;
    }
    case "feat":
      return cards.categories[item.details.category as keyof typeof cards.categories] ?? item.details.category;
    case "herb":
      return cards.herbCategories[item.details.category as keyof typeof cards.herbCategories] ?? item.details.category;
    case "forge":
      return itemKind(item.details.category, item.details.section, cards.forge);
    default:
      return unknownKind(item);
  }
}

/**
 * Dónde se abre: el personaje en su hoja; una tarjeta, en su tomo abierta para leerla (ahí está «Editar»). Un objeto de
 * la Forja, en la pestaña de su categoría.
 */
function itemHref(item: LibraryItem, locale: Locale) {
  if (item.kind === "character") return href(locale, `${KIND_ROUTES.character.page}/${item.id}`);
  const page = item.kind === "forge" ? forgeTabPath(item.details.category) : KIND_ROUTES[item.kind].page;
  return `${href(locale, page)}?${VIEW_PARAM[locale]}=${cardParam(item.kind, item.id)}`;
}

/** El tomo de cada tipo: de ahí sale el ícono de la tarjeta. */
const KIND_TOME: Record<LibraryKind, TomeId> = {
  character: "characters",
  spell: "arcana",
  feat: "feats",
  herb: "herbarium",
  forge: "forge",
};
const kindIcon = (kind: LibraryKind) => TOMES.find((t) => t.id === KIND_TOME[kind])?.icon;

function ItemCard({ item, locale, dict: fullDict }: { item: LibraryItem; locale: Locale; dict: Dictionary }) {
  const dict = fullDict.library;
  const openHref = itemHref(item, locale);
  const updated = new Intl.DateTimeFormat(HTML_LANG[locale], { dateStyle: "medium" }).format(new Date(item.updated_at));
  return (
    <li className="list-none">
      <Card className="h-full px-6 pt-7 pb-5">
        <CardHeader className="flex-1">
          <div className="flex w-full items-center justify-between gap-3">
            <span className="flex items-center gap-2.5">
              {item.kind === "character" && item.portrait?.status === "ready" ? (
                // El retrato en lugar del ícono: la mitad de arriba de la lámina, que es de cuerpo entero. Sin
                // optimizar: la ruta pide la sesión del visitante (ver `PortraitFigure`).
                <Image
                  src={portraitUrl(item.id, item.portrait.version)}
                  alt=""
                  width={48}
                  height={64}
                  unoptimized
                  className="block h-16 w-12 border border-ink/15 bg-paper object-cover object-top"
                />
              ) : (
                <span className="block size-9 text-ink">{kindIcon(item.kind)}</span>
              )}
              <span className="typed-label text-ink-soft">{dict.kinds[item.kind]}</span>
            </span>
            {item.shared && <span className="typed-label text-oxblood">{dict.shared}</span>}
          </div>
          <CardTitle className="text-[28px]">
            <Link href={openHref} className="text-ink no-underline hover:text-oxblood">
              {item.title}
            </Link>
          </CardTitle>
          <CardDescription>{describeItem(item, locale, fullDict)}</CardDescription>
          <p className="typed-label m-0 font-normal text-ink-soft">{dict.updated.replace("{date}", updated)}</p>
        </CardHeader>
        <CardFooter className="pt-4">
          <ItemActions
            kind={item.kind}
            id={String(item.id)}
            title={item.title}
            shared={item.shared}
            // Una tarjeta suelta no se comparte por link (todavía).
            shareable={item.kind === "character"}
            openHref={openHref}
            locale={locale}
            dict={dict}
          />
        </CardFooter>
      </Card>
    </li>
  );
}

/** Todo lo que guardó el usuario. Privada: sin sesión, manda a ingresar. */
export default async function LibraryPage({ searchParams }: PageProps<"/[lang]/library">) {
  const [search, locale, fullDict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  const dict = fullDict.library;
  const requested = Number(Array.isArray(search.n) ? search.n[0] : search.n);
  const shown = Math.min(MAX_SHOWN, Math.max(PAGE_SIZE, Number.isFinite(requested) ? Math.floor(requested) : PAGE_SIZE));
  // Una de más para saber si hay otra tanda.
  const result = await listLibrary(shown + 1);
  if (!result.ok && result.reason === "signed-out") redirect(href(locale, "/sign-in"));

  const items = result.ok ? result.data.slice(0, shown) : [];
  const hasMore = result.ok && result.data.length > shown && shown < MAX_SHOWN;
  const createHref = `${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`;

  return (
    <main className="ci-container pt-12">
      <div className="flex max-w-[60ch] flex-col items-start gap-3 pb-8">
        <h1 className="display ci-h2">{dict.title}</h1>
        <p className="m-0 text-[19px] leading-snug text-pretty">{dict.lede}</p>
      </div>

      {!result.ok ? (
        <Card surface="wash">
          <CardContent className="px-[clamp(20px,4.5vw,56px)] py-10">
            <p role="alert" className="m-0 text-[19px]">
              {dict.apiDown}
            </p>
            <Link href={href(locale, "/library")} className={buttonVariants({ variant: "outline" })}>
              {dict.retry}
            </Link>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card surface="wash">
          <CardContent className="px-[clamp(20px,4.5vw,56px)] py-12">
            <h2 className="display m-0 text-[32px]">{dict.emptyTitle}</h2>
            <p className="m-0 max-w-[52ch] text-[19px]">{dict.emptyText}</p>
            <Link href={createHref} className={buttonVariants({ size: "lg" })}>
              {dict.create}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="m-0 grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-7 p-0">
            {items.map((item) => (
              <ItemCard key={`${item.kind}:${item.id}`} item={item} locale={locale} dict={fullDict} />
            ))}
          </ul>
          {hasMore && (
            <div className="mt-9 flex justify-center">
              <Link href={`${href(locale, "/library")}?n=${shown + PAGE_SIZE}`} scroll={false} className={buttonVariants({ variant: "outline" })}>
                {dict.more}
              </Link>
            </div>
          )}
        </>
      )}
    </main>
  );
}
