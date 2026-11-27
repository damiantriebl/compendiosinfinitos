import { href } from "@repo/i18n";
import { redirect } from "next/navigation";
import { getLocale } from "../dictionaries";

/** La hoja de personaje vive en el tomo de Civiles; `/hoja` lleva ahí, en el mismo idioma. */
export default async function SheetPage() {
  redirect(href(await getLocale(), "/civilians"));
}
