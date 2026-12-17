import { DEFAULT_LOCALE, HTML_LANG, LOCALES, creatureSegment, href, localizePath, parseCreatureSegment, type Locale } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { ApiUnreachable } from "../../../../lib/api";
import { creaturePath, monsterStatBlock, readMonster, type MonsterRead } from "../../../../lib/bestiary";
import { TomeHero } from "../../_compendium/tome-page";
import { ApiDownNotice } from "../../arcana/browser-page";
import { getDictionary, getLocale } from "../../dictionaries";
import { CreatureSheet } from "../creature-sheet";
import { CreatureSpread } from "../creature-spread";
import { CREATURE_LORE, LEGACY_CREATURE_SEGMENTS } from "../creatures";

/**
 * La página de una criatura: `/es/bestiario/204-tarasca`. El segmento es `<id>-<slug>` y solo el id decide la
 * criatura; el slug es su nombre en el idioma de la página, para quien lee la URL.
 *
 * Se arma al pedirla, con la criatura de la API:
 * - un slug que no es el de ese idioma (`/en/bestiary/204-tarasca`, `/es/bestiario/204`) redirige (308) al correcto;
 * - los links de antes del listado (`/es/bestiario/cenizo`) redirigen (308) a la criatura (`LEGACY_CREATURE_SEGMENTS`);
 * - un id que no existe, o un segmento sin id, da 404;
 * - con la API caída, el aviso de Arcana.
 *
 * Las criaturas con relato (`CREATURE_LORE`) tienen doble página; las demás, una hoja sola.
 */

type Params = PageProps<"/[lang]/bestiary/[creature]">["params"];

/** Una lectura por pedido aunque la pidan la metadata y la página. `null` = la API no responde. */
const readCreature = cache(async (id: number, locale: Locale): Promise<MonsterRead | undefined | null> => {
  try {
    return await readMonster(id, locale);
  } catch (error) {
    if (error instanceof ApiUnreachable) return null;
    throw error;
  }
});

/** La criatura del segmento, o `null` si la API no responde. Redirige o da 404 antes de devolver. */
async function resolveCreature(params: Params): Promise<{ segment: string; monster: MonsterRead | null }> {
  const [{ creature: segment }, locale] = await Promise.all([params, getLocale()]);
  // `Object.hasOwn`: un segmento como `constructor` no tiene que leer el prototipo del mapa.
  const id = Object.hasOwn(LEGACY_CREATURE_SEGMENTS, segment) ? LEGACY_CREATURE_SEGMENTS[segment] : parseCreatureSegment(segment)?.id;
  if (id === undefined) notFound();
  const monster = await readCreature(id, locale);
  if (monster === null) return { segment, monster };
  if (!monster) notFound();
  if (segment !== creatureSegment(id, monster.name)) permanentRedirect(href(locale, creaturePath(id, monster.name)));
  return { segment, monster };
}

export async function generateMetadata({ params }: PageProps<"/[lang]/bestiary/[creature]">): Promise<Metadata> {
  const [{ monster }, locale, dict] = await Promise.all([resolveCreature(params), getLocale(), getDictionary()]);
  const tome = dict.tomes.bestiary.name;
  if (!monster) return { title: tome };

  const lore = CREATURE_LORE[monster.id];
  const description = lore
    ? dict.bestiary.creatures[lore.key].lore[0]
    : `${monsterStatBlock(monster, locale).line} · ${dict.bestiary.labels.cr} ${monster.cr}`;
  // Cada idioma tiene su slug: las alternativas se arman con `names`, no con la ruta de esta página (que redirigiría).
  const pathIn = (l: Locale) => creaturePath(monster.id, monster.names[l] ?? monster.names.en ?? monster.name);
  const languages: Record<string, string> = Object.fromEntries(LOCALES.map((l) => [HTML_LANG[l], href(l, pathIn(l))]));
  // Como en `pageMetadata`: la ruta sin prefijo, que el proxy manda al idioma de cada visitante.
  languages["x-default"] = localizePath(pathIn(DEFAULT_LOCALE), DEFAULT_LOCALE);
  return {
    title: `${monster.name} — ${tome}`,
    description,
    alternates: { canonical: href(locale, creaturePath(monster.id, monster.name)), languages },
  };
}

export default async function CreaturePage({ params }: PageProps<"/[lang]/bestiary/[creature]">) {
  const [{ segment, monster }, locale, dict] = await Promise.all([resolveCreature(params), getLocale(), getDictionary()]);
  const t = dict.bestiary;

  let body;
  if (!monster) {
    body = <ApiDownNotice text={t.apiDown} retry={t.retry} retryHref={href(locale, `/bestiary/${segment}`)} />;
  } else {
    const block = monsterStatBlock(monster, locale);
    body = CREATURE_LORE[monster.id] ? <CreatureSpread id={monster.id} block={block} /> : <CreatureSheet block={block} />;
  }

  return (
    <main>
      <TomeHero id="bestiary" />
      <div className="ci-container">
        <Link href={href(locale, "/bestiary")} className={buttonVariants({ variant: "link", size: "inline", className: "gap-2.5 text-[19px]" })}>
          <ArrowLeft aria-hidden="true" />
          {t.back}
        </Link>
        {body}
      </div>
    </main>
  );
}
