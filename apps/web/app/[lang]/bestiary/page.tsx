import { href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  PAGE_SIZE,
  bestiarySearch,
  listMonsters,
  listSubtypes,
  orderOf,
  parseBestiaryFilters,
  type BestiaryFilters,
} from "../../../lib/bestiary";
import { TomeHero } from "../_compendium/tome-page";
import { ApiDownNotice } from "../arcana/browser-page";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { BestiaryFilterForm } from "./bestiary-filters";
import { CreatureTable } from "./creature-table";

export async function generateMetadata(): Promise<Metadata> {
  const { tomes } = await getDictionary();
  return pageMetadata("/bestiary", { title: tomes.bestiary.name, description: tomes.bestiary.description });
}

/** La URL del listado con esos filtros y esa página. */
const listingUrl = (base: string, filters: BestiaryFilters, page?: number) => {
  const search = bestiarySearch(filters, { page }).toString();
  return search ? `${base}?${search}` : base;
};

/**
 * El Bestiario: las criaturas de la SRD y las de «Compendios», de a 20, con filtros en un formulario GET
 * (`?tipo=dragon&vd_min=10`): la lista se puede compartir y anda sin JavaScript. Los parámetros inválidos se ignoran y
 * una página más allá de la última lleva a la última. Cada fila se abre para ver la ficha
 * (`docs/superpowers/specs/2026-12-17-bestiary-listing-design.md`).
 */
export default async function BestiaryPage({ searchParams }: PageProps<"/[lang]/bestiary">) {
  const [search, locale, dict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  const t = dict.bestiary;
  const filters = parseBestiaryFilters(search);
  const [listing, subtypes] = await Promise.all([listMonsters(filters, locale), listSubtypes(locale)]);
  const base = href(locale, "/bestiary");

  const pages = listing ? Math.max(1, Math.ceil(listing.total / PAGE_SIZE)) : 1;
  if (listing && listing.total > 0 && filters.page > pages) redirect(listingUrl(base, filters, pages));

  let body;
  if (listing === null) {
    body = <ApiDownNotice text={t.apiDown} retry={t.retry} retryHref={base} />;
  } else if (listing.items.length === 0) {
    // El link para limpiar los filtros es el del formulario, justo arriba.
    body = (
      <p role="status" className="m-0 py-6 text-[19px]">
        {t.empty}
      </p>
    );
  } else {
    const pagerLink = buttonVariants({ variant: "link", size: "inline", className: "gap-2" });
    body = (
      <>
        <p role="status" className="m-0 mb-4 text-ink-soft">
          {listing.total === 1 ? t.countOne : t.count.replace("{n}", String(listing.total))}
        </p>
        <CreatureTable monsters={listing.items} order={orderOf(filters)} locale={locale} t={t} />
        <nav aria-label={t.paginationLabel} className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          {filters.page > 1 ? (
            <Link href={listingUrl(base, filters, filters.page - 1)} className={pagerLink} rel="prev">
              <ArrowLeft aria-hidden="true" />
              {t.previousPage}
            </Link>
          ) : (
            <span />
          )}
          <p className="m-0 text-ink-soft">{t.pageOf.replace("{page}", String(filters.page)).replace("{pages}", String(pages))}</p>
          {filters.page < pages ? (
            <Link href={listingUrl(base, filters, filters.page + 1)} className={pagerLink} rel="next">
              {t.nextPage}
              <ArrowRight aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </>
    );
  }

  return (
    <main>
      <TomeHero id="bestiary" lede={t.lede} />
      <div className="ci-container mt-9">
        <BestiaryFilterForm action={base} filters={filters} subtypes={subtypes} locale={locale} t={t} />
        {body}
      </div>
    </main>
  );
}
