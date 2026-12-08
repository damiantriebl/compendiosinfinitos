import { HTML_LANG, href, readEditParam, readViewParam } from "@repo/i18n";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "../../../lib/auth/server";
import { parseCardParam } from "../../../lib/cards";
import {
  FORGE_CATEGORIES,
  FORGE_RARITIES,
  FORGE_SECTIONS,
  FORGE_TAB_PATH,
  forgeTabPath,
  type ForgeCard,
  type ForgeCategory,
  type ForgeSection,
} from "../../../lib/forge";
import { FORGE_ICONS } from "../_compendium/forge-icons";
import { TomeHero } from "../_compendium/tome-page";
import { TomeTabs } from "../_compendium/tome-tabs";
import { listForge, readCard } from "../arcana/actions";
import {
  ApiDownNotice,
  FilterForm,
  first,
  NEEDS_SESSION,
  parseOrigin,
  redirectMisplacedParam,
  SignInNotice,
  toRow,
} from "../arcana/browser-page";
import { CardBrowser, type CardSection } from "../arcana/card-browser";
import type { CardTarget } from "../arcana/card-view";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { isTableCategory, rarityName, rowDetail, sectionTitle, tableCells, tableColumns, tableWidths } from "./forge-format";

/**
 * La Forja (`docs/specs/forge.md`): cinco pestañas, una por categoría, cada una con su ruta y su `page.tsx`, que es
 * esta página con su categoría. Se arma como el Herbolario (`arcana/herbarium/page.tsx`):
 *
 * - la cabecera del tomo con la fila de pestañas debajo (`TomeTabs` en su forma `row`);
 * - filtros de nombre, sección y origen en un formulario GET (`?q=&seccion=&origen=`), y en los mágicos, rareza exacta y
 *   sintonización (`?rareza=&sintonizacion=`);
 * - una sección de la lista por cada sección de la categoría, en el orden de `FORGE_SECTIONS`, ordenada por nombre en el
 *   idioma de la página;
 * - `?ver=forge-3012` abre un objeto para leerlo y `?editar=forge-1000001`, uno propio en el editor. Si es de otra
 *   categoría, redirige a su pestaña; un parámetro de conjuro, dote o herbolario, a su página.
 */

type SearchParams = Record<string, string | string[] | undefined>;

/** La metadata de una pestaña: su título y su bajada, y la URL de la pestaña en cada idioma. */
export async function forgeMetadata(category: ForgeCategory): Promise<Metadata> {
  const { forge } = await getDictionary();
  const tab = forge.tabs[category];
  return pageMetadata(FORGE_TAB_PATH[category], { title: tab.title, description: tab.lede });
}

const isSection = (category: ForgeCategory, value: string | undefined): value is ForgeSection =>
  value !== undefined && (FORGE_SECTIONS[category] as readonly string[]).includes(value);

export async function ForgePage({ category, searchParams }: { category: ForgeCategory; searchParams: Promise<SearchParams> }) {
  const [search, locale, dict, user] = await Promise.all([searchParams, getLocale(), getDictionary(), getSessionUser()]);
  const t = dict.forge;
  const cards = dict.cards.forge;
  const tab = t.tabs[category];
  const magic = category === "magic";

  const wanted = parseCardParam(readEditParam(search));
  const viewed = parseCardParam(readViewParam(search));
  const forgeId = (p: typeof viewed) => (p?.kind === "forge" ? p.id : undefined);

  const q = first(search.q)?.trim() ?? "";
  const rawSection = first(search.seccion);
  const section = isSection(category, rawSection) ? rawSection : undefined;
  const rawRarity = first(search.rareza);
  const rarity = magic ? FORGE_RARITIES.find((r) => r === rawRarity) : undefined;
  const rawAttunement = first(search.sintonizacion);
  const attunement = magic && (rawAttunement === "si" || rawAttunement === "no") ? rawAttunement : undefined;
  const origin = parseOrigin(first(search.origen));
  const signedIn = user !== null;
  const needsSignIn = !signedIn && NEEDS_SESSION.includes(origin);

  const viewedId = forgeId(viewed);
  const wantedId = forgeId(wanted);
  const [items, viewedCard, editedCard] = await Promise.all([
    needsSignIn ? [] : listForge({ q, category, section, rarity, attunement, origin }, locale),
    viewedId ? readCard("forge", viewedId, locale) : null,
    wantedId ? readCard("forge", wantedId, locale) : null,
  ]);

  // Un objeto de otra categoría se abre en su pestaña (ya leído, se sabe cuál es); uno de otro tipo, en su tomo.
  const ownPage = (p: NonNullable<typeof viewed>) => {
    const card = p === wanted ? editedCard : viewedCard;
    return card && card.category !== category ? forgeTabPath(card.category) : undefined;
  };
  redirectMisplacedParam("forge", locale, wanted, viewed, ownPage);

  const initialView: CardTarget | null =
    viewedId && viewedCard ? { kind: "forge", id: viewedId, name: viewedCard.name, card: viewedCard as ForgeCard } : null;
  // Solo se edita una tarjeta propia.
  const initialEdit = editedCard?.mine ? { kind: "forge" as const, card: editedCard as ForgeCard } : null;

  // Una sección por cada una de la categoría, en el orden de la spec; las vacías no se muestran. Dentro de cada una, por
  // nombre en el idioma de la página (la API ordena por id).
  const collator = new Intl.Collator(HTML_LANG[locale], { sensitivity: "base", numeric: true });
  const sections: CardSection[] = FORGE_SECTIONS[category].map((s) => ({
    key: s,
    title: sectionTitle(category, s, cards),
    rows: [],
  }));
  // Armas y armaduras van en tabla, un dato por columna; lo demás, en grilla con un dato al lado del nombre.
  const table = isTableCategory(category);
  for (const item of items ?? []) {
    const row = toRow(item, rowDetail(item, locale, cards));
    sections.find((s) => s.key === item.section)?.rows.push(table ? { ...row, cells: tableCells(item, locale, cards) } : row);
  }
  const columns = table
    ? { name: cards.columnName, cells: tableColumns(category, cards), widths: tableWidths(category) }
    : undefined;
  for (const s of sections) s.rows.sort((a, b) => collator.compare(a.name, b.name));

  const filtered = Boolean(q || section || rarity || attunement || origin !== "todos");
  const base = href(locale, FORGE_TAB_PATH[category]);
  const labels = { ...t, searchPlaceholder: tab.placeholder };
  const idPrefix = `forge-${category}`;
  const tabs = FORGE_CATEGORIES.map((c) => ({
    path: FORGE_TAB_PATH[c],
    icon: FORGE_ICONS[c],
    name: t.tabs[c].name,
    line: t.tabs[c].line,
  }));

  let body;
  if (needsSignIn) {
    body = <SignInNotice locale={locale} text={t.signInForOrigin} dict={dict.cards} />;
  } else if (items === null) {
    body = <ApiDownNotice text={t.apiDown} retry={t.retry} retryHref={base} />;
  } else {
    body = (
      <CardBrowser
        // Una lista nueva (otros filtros) arranca sin estrellas pendientes.
        key={`${category}|${q}|${section}|${rarity}|${attunement}|${origin}`}
        kind="forge"
        basePath={FORGE_TAB_PATH[category]}
        // «Nuevo objeto» arranca en la categoría de la pestaña (y en la sección filtrada, si hay una).
        preset={{ category, ...(section ? { sections: [section] } : {}) }}
        sections={sections}
        columns={columns}
        initialView={initialView}
        initialEdit={initialEdit}
        signedIn={signedIn}
        locale={locale}
        dict={dict.cards}
        labels={labels}
      />
    );
  }

  return (
    <main>
      <TomeHero
        id="forge"
        lede={tab.lede}
        below={<TomeTabs variant="row" label={t.label} sections={tabs} current={FORGE_TAB_PATH[category]} locale={locale} />}
      />
      <div className="ci-container mt-9">
        <FilterForm action={base} idPrefix={idPrefix} q={q} origin={origin} filtered={filtered} labels={labels}>
          {FORGE_SECTIONS[category].length > 1 && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-section`}>{t.sectionLabel}</Label>
              <NativeSelect id={`${idPrefix}-section`} name="seccion" defaultValue={section ?? ""}>
                <NativeSelectOption value="">{t.anySection}</NativeSelectOption>
                {FORGE_SECTIONS[category].map((s) => (
                  <NativeSelectOption key={s} value={s}>
                    {sectionTitle(category, s, cards)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          {magic && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${idPrefix}-rarity`}>{t.rarityLabel}</Label>
                <NativeSelect id={`${idPrefix}-rarity`} name="rareza" defaultValue={rarity ?? ""}>
                  <NativeSelectOption value="">{t.anyRarity}</NativeSelectOption>
                  {FORGE_RARITIES.map((r) => (
                    <NativeSelectOption key={r} value={r}>
                      {rarityName(r, cards)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${idPrefix}-attunement`}>{t.attunementLabel}</Label>
                <NativeSelect id={`${idPrefix}-attunement`} name="sintonizacion" defaultValue={attunement ?? ""}>
                  <NativeSelectOption value="">{t.anyAttunement}</NativeSelectOption>
                  <NativeSelectOption value="si">{t.attunementOptions.si}</NativeSelectOption>
                  <NativeSelectOption value="no">{t.attunementOptions.no}</NativeSelectOption>
                </NativeSelect>
              </div>
            </>
          )}
        </FilterForm>
        {magic && (
          // Las pociones de la SRD viven en el Herbolario (`docs/specs/forge.md`, decisión 9).
          <p className="-mt-4 mb-8 text-[17px] text-ink-soft">
            {t.potionsBefore}
            <Link href={`${href(locale, "/arcana/herbarium")}?categoria=potion`} className="text-oxblood">
              {t.potionsLink}
            </Link>
            {t.potionsAfter}
          </p>
        )}
        {body}
      </div>
    </main>
  );
}
