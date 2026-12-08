import { href, readEditParam, readViewParam } from "@repo/i18n";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import type { Metadata } from "next";
import { getSessionUser } from "../../../../lib/auth/server";
import { HERB_CATEGORIES, parseCardParam, type HerbCard } from "../../../../lib/cards";
import { TomeHero } from "../../_compendium/tome-page";
import { getDictionary, getLocale, pageMetadata } from "../../dictionaries";
import { listHerbs, readCard } from "../actions";
import { ArcanaTabs } from "../arcana-tabs";
import {
  ApiDownNotice,
  FilterForm,
  first,
  NEEDS_SESSION,
  parseOrigin,
  redirectMisplacedParam,
  SignInNotice,
  toRow,
} from "../browser-page";
import { CardBrowser, type CardSection } from "../card-browser";
import type { CardTarget } from "../card-view";

export async function generateMetadata(): Promise<Metadata> {
  const { tomes } = await getDictionary();
  return pageMetadata("/arcana/herbarium", { title: tomes.herbarium.name, description: tomes.herbarium.description });
}

/**
 * Herbolario, la segunda pestaña de Arcana (`docs/specs/herbarium.md`): venenos, pociones y ungüentos de la SRD, las
 * entradas publicadas por la comunidad, mis favoritas y las mías. Se arma como Dotes: filtros de nombre, categoría y
 * origen en un formulario GET (`?q=&categoria=&origen=`), `?ver=herb-3` abre una entrada para leerla y
 * `?editar=herb-1000003`, una propia en el editor. Un parámetro de conjuro o de dote redirige a su página.
 */
export default async function HerbariumPage({ searchParams }: PageProps<"/[lang]/arcana/herbarium">) {
  const [search, locale, dict, user] = await Promise.all([searchParams, getLocale(), getDictionary(), getSessionUser()]);
  const t = dict.herbarium;

  const wanted = parseCardParam(readEditParam(search));
  const viewed = parseCardParam(readViewParam(search));
  redirectMisplacedParam("herb", locale, wanted, viewed);

  const q = first(search.q)?.trim() ?? "";
  const rawCategory = first(search.categoria);
  const category = HERB_CATEGORIES.find((c) => c === rawCategory);
  const origin = parseOrigin(first(search.origen));
  const signedIn = user !== null;
  const needsSignIn = !signedIn && NEEDS_SESSION.includes(origin);

  const [herbs, viewedCard, editedCard] = await Promise.all([
    needsSignIn ? [] : listHerbs({ q, category, origin }, locale),
    viewed ? readCard("herb", viewed.id, locale) : null,
    wanted ? readCard("herb", wanted.id, locale) : null,
  ]);
  const initialView: CardTarget | null =
    viewed && viewedCard ? { kind: "herb", id: viewed.id, name: viewedCard.name, card: viewedCard as HerbCard } : null;
  // Solo se edita una tarjeta propia.
  const initialEdit = editedCard?.mine ? { kind: "herb" as const, card: editedCard as HerbCard } : null;

  // Una sección por categoría, en el orden de la tabla de la spec; las vacías (hierbas, raíces y plasmas, sin tarjetas
  // de usuarios) no se muestran. La API ordena por id: las propias quedan en su categoría, no todas al final.
  const sections: CardSection[] = HERB_CATEGORIES.map((c) => ({ key: c, title: dict.cards.herbSections[c], rows: [] }));
  for (const h of herbs ?? []) {
    if ("category" in h) sections.find((s) => s.key === h.category)?.rows.push(toRow(h));
  }
  const filtered = Boolean(q || category || origin !== "todos");
  const base = href(locale, "/arcana/herbarium");

  let body;
  if (needsSignIn) {
    body = <SignInNotice locale={locale} text={t.signInForOrigin} dict={dict.cards} />;
  } else if (herbs === null) {
    body = <ApiDownNotice text={t.apiDown} retry={t.retry} retryHref={base} />;
  } else {
    body = (
      <CardBrowser
        // Una lista nueva (otros filtros) arranca sin estrellas pendientes.
        key={`${q}|${category}|${origin}`}
        kind="herb"
        basePath="/arcana/herbarium"
        sections={sections}
        initialView={initialView}
        initialEdit={initialEdit}
        signedIn={signedIn}
        locale={locale}
        dict={dict.cards}
        labels={t}
      />
    );
  }

  return (
    <main>
      <TomeHero id="arcana" lede={t.lede} aside={<ArcanaTabs current="herbarium" />} />
      <div className="ci-container mt-9">
        <FilterForm action={base} idPrefix="herbs" q={q} origin={origin} filtered={filtered} labels={t}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="herbs-category">{t.categoryLabel}</Label>
            <NativeSelect id="herbs-category" name="categoria" defaultValue={category ?? ""}>
              <NativeSelectOption value="">{t.anyCategory}</NativeSelectOption>
              {HERB_CATEGORIES.map((c) => (
                <NativeSelectOption key={c} value={c}>
                  {dict.cards.herbSections[c]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </FilterForm>
        {body}
      </div>
    </main>
  );
}
