import type { Metadata } from "next";
import { ForgePage, forgeMetadata } from "./forge-page";

export function generateMetadata(): Promise<Metadata> {
  return forgeMetadata("weapon");
}

/** La Forja abre en su primera pestaña, Armas (`docs/specs/forge.md`). Las otras cuatro son rutas hijas. */
export default function ForgeWeaponsPage({ searchParams }: PageProps<"/[lang]/forge">) {
  return <ForgePage category="weapon" searchParams={searchParams} />;
}
