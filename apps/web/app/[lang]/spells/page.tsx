import { href } from "@repo/i18n";
import { redirect } from "next/navigation";
import { getLocale } from "../dictionaries";

/**
 * `/conjuros` se unió a Arcana, que ahora es el buscador de conjuros. Los links viejos llegan ahí con los mismos
 * filtros (`?q=&clase=&nivel=&ver=`).
 */
export default async function SpellsPage({ searchParams }: PageProps<"/[lang]/spells">) {
  const [search, locale] = await Promise.all([searchParams, getLocale()]);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, v);
  }
  const query = params.toString();
  redirect(`${href(locale, "/arcana")}${query ? `?${query}` : ""}`);
}
