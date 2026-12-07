import { href } from "@repo/i18n";
import { redirect } from "next/navigation";
import { getLocale } from "../dictionaries";

/**
 * El tomo Herbolario es una pestaña de Arcana (`docs/specs/herbarium.md`). La tarjeta del home, el menú de tomos y los
 * links viejos llegan ahí con los mismos parámetros (`?q=&categoria=&ver=`).
 */
export default async function HerbariumTomePage({ searchParams }: PageProps<"/[lang]/herbarium">) {
  const [search, locale] = await Promise.all([searchParams, getLocale()]);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, v);
  }
  const query = params.toString();
  redirect(`${href(locale, "/arcana/herbarium")}${query ? `?${query}` : ""}`);
}
