/**
 * Página de desarrollo de `TomeTabs` en su forma `row` (`docs/specs/forge.md`, «Pestañas en una fila»): la cabecera de
 * la Forja con sus cinco pestañas debajo, como en el boceto, antes de que existan las páginas. `?actual=armor` marca
 * otra pestaña. Los links van a las rutas de la Forja, que todavía no existen.
 *
 * Los textos son de muestra y viven acá: cuando la Forja tenga sus páginas, salen del diccionario (`dict.forge`).
 */
import { translate, type Localized } from "@repo/i18n";
import type { Metadata } from "next";
import { FORGE_CATEGORIES, FORGE_TAB_PATH, isForgeCategory, type ForgeCategory } from "../../../../../lib/forge";
import { FORGE_ICONS } from "../../../_compendium/forge-icons";
import { TomeHero } from "../../../_compendium/tome-page";
import { TomeTabs } from "../../../_compendium/tome-tabs";
import { getLocale, pageMetadata } from "../../../dictionaries";
import { ArcanaTabs } from "../../arcana-tabs";

const TITLE: Localized = { es: "Pestañas de un tomo (desarrollo)", en: "Tome tabs (development)", pt: "Abas de um tomo (desenvolvimento)" };
const DESCRIPTION: Localized = {
  es: "Página de desarrollo de las pestañas de los tomos.",
  en: "Development page for the tome tabs.",
  pt: "Página de desenvolvimento das abas dos tomos.",
};
const LABEL: Localized = { es: "Secciones de la Forja", en: "Forge sections", pt: "Seções da Forja" };
const ASIDE_TITLE: Localized = { es: "La forma `aside`, en Arcana", en: "The `aside` variant, in Arcana", pt: "A forma `aside`, em Arcana" };

const SAMPLE: Record<ForgeCategory, { name: Localized; line: Localized }> = {
  weapon: {
    name: { es: "Armas", en: "Weapons", pt: "Armas" },
    line: { es: "Espadas, arcos y ballestas", en: "Swords, bows and crossbows", pt: "Espadas, arcos e bestas" },
  },
  armor: {
    name: { es: "Armaduras", en: "Armor", pt: "Armaduras" },
    line: { es: "De cuero, de malla, de placas y escudos", en: "Leather, mail, plate and shields", pt: "De couro, de malha, de placas e escudos" },
  },
  magic: {
    name: { es: "Objetos mágicos", en: "Magic items", pt: "Itens mágicos" },
    line: { es: "Anillos, varitas, bastones y maravillas", en: "Rings, wands, staffs and wonders", pt: "Anéis, varinhas, cajados e maravilhas" },
  },
  trinket: {
    name: { es: "Baratijas", en: "Trinkets", pt: "Bugigangas" },
    line: { es: "Cien rarezas para el bolsillo", en: "A hundred oddities for your pocket", pt: "Cem curiosidades para o bolso" },
  },
  gear: {
    name: { es: "Objetos no mágicos", en: "Nonmagical items", pt: "Itens comuns" },
    line: { es: "Equipo, herramientas, monturas y barcos", en: "Gear, tools, mounts and ships", pt: "Equipamento, ferramentas, montarias e navios" },
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    ...(await pageMetadata("/arcana/dev/tome-tabs", { title: translate(TITLE, locale), description: translate(DESCRIPTION, locale) })),
    robots: { index: false },
  };
}

export default async function TomeTabsDevPage({ searchParams }: PageProps<"/[lang]/arcana/dev/tome-tabs">) {
  const [{ actual }, locale] = await Promise.all([searchParams, getLocale()]);
  const current: ForgeCategory = isForgeCategory(actual) ? actual : "weapon";
  const sections = FORGE_CATEGORIES.map((c) => ({
    path: FORGE_TAB_PATH[c],
    icon: FORGE_ICONS[c],
    name: translate(SAMPLE[c].name, locale),
    line: translate(SAMPLE[c].line, locale),
  }));

  return (
    <main>
      <TomeHero
        id="forge"
        below={<TomeTabs variant="row" label={translate(LABEL, locale)} sections={sections} current={FORGE_TAB_PATH[current]} locale={locale} />}
      />
      <section className="ci-container mt-9 flex flex-col items-start gap-4">
        <h2 className="typed-label m-0 text-ink-soft">{translate(ASIDE_TITLE, locale)}</h2>
        <ArcanaTabs current="spells" />
      </section>
    </main>
  );
}
