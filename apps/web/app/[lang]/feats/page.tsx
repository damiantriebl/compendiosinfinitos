import { href, readEditParam, readViewParam } from "@repo/i18n";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import type { Metadata } from "next";
import { getSessionUser } from "../../../lib/auth/server";
import { FEAT_CATEGORIES, parseCardParam, type FeatCard } from "../../../lib/cards";
import { TomeHero } from "../_compendium/tome-page";
import { listFeats, readCard } from "../arcana/actions";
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

export async function generateMetadata(): Promise<Metadata> {
  const { tomes } = await getDictionary();
  return pageMetadata("/feats", { title: tomes.feats.name, description: tomes.feats.description });
}

/**
 * Dotes: el buscador de dotes, igual que Arcana para los conjuros (`docs/specs/user-cards.md`). Junta la SRD, las
 * publicadas por la comunidad, mis favoritas y las mías, con filtros de nombre, categoría y origen en un formulario GET
 * (`?q=&categoria=&origen=`). `?ver=feat-1` abre una dote para leerla; `?editar=feat-1000003`, una propia en el editor.
 * Un parámetro de conjuro redirige a Arcana.
 */
export default async function FeatsPage({ searchParams }: PageProps<"/[lang]/feats">) {
  const [search, locale, dict, user] = await Promise.all([searchParams, getLocale(), getDictionary(), getSessionUser()]);
  const t = dict.feats;

  const wanted = parseCardParam(readEditParam(search));
  const viewed = parseCardParam(readViewParam(search));
  redirectMisplacedParam("feat", locale, wanted, viewed);

  const q = first(search.q)?.trim() ?? "";
  const rawCategory = first(search.categoria);
  const category = FEAT_CATEGORIES.find((c) => c === rawCategory);
  const origin = parseOrigin(first(search.origen));
  const signedIn = user !== null;
  const needsSignIn = !signedIn && NEEDS_SESSION.includes(origin);

  const [feats, viewedCard, editedCard] = await Promise.all([
    needsSignIn ? [] : listFeats({ q, category, origin }, locale),
    viewed ? readCard("feat", viewed.id, locale) : null,
    wanted ? readCard("feat", wanted.id, locale) : null,
  ]);
  const initialView: CardTarget | null =
    viewed && viewedCard ? { kind: "feat", id: viewed.id, name: viewedCard.name, card: viewedCard as FeatCard } : null;
  // Solo se edita una tarjeta propia.
  const initialEdit = editedCard?.mine ? { kind: "feat" as const, card: editedCard as FeatCard } : null;

  // Una sección por categoría, en el orden del libro. La API ordena por id: así las dotes propias (ids altos) quedan en
  // su categoría y no todas al final.
  const sections: CardSection[] = FEAT_CATEGORIES.map((c) => ({ key: c, title: dict.cards.categories[c], rows: [] }));
  for (const f of feats ?? []) {
    if ("category" in f) sections.find((s) => s.key === f.category)?.rows.push(toRow(f));
  }
  const filtered = Boolean(q || category || origin !== "todos");
  const base = href(locale, "/feats");

  let body;
  if (needsSignIn) {
    body = <SignInNotice locale={locale} text={t.signInForOrigin} dict={dict.cards} />;
  } else if (feats === null) {
    body = <ApiDownNotice text={t.apiDown} retry={t.retry} retryHref={base} />;
  } else {
    body = (
      <CardBrowser
        // Una lista nueva (otros filtros) arranca sin estrellas pendientes.
        key={`${q}|${category}|${origin}`}
        kind="feat"
        basePath="/feats"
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
      <TomeHero id="feats" lede={t.lede} />
      <div className="ci-container mt-9">
        <FilterForm action={base} idPrefix="feats" q={q} origin={origin} filtered={filtered} labels={t}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="feats-category">{t.categoryLabel}</Label>
            <NativeSelect id="feats-category" name="categoria" defaultValue={category ?? ""}>
              <NativeSelectOption value="">{t.anyCategory}</NativeSelectOption>
              {FEAT_CATEGORIES.map((c) => (
                <NativeSelectOption key={c} value={c}>
                  {dict.cards.categories[c]}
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
