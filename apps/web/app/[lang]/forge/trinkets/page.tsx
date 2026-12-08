import type { Metadata } from "next";
import { ForgePage, forgeMetadata } from "../forge-page";

export function generateMetadata(): Promise<Metadata> {
  return forgeMetadata("trinket");
}

/** La pestaña Baratijas de la Forja: `/es/forja/baratijas`. */
export default function ForgeTrinketsPage({ searchParams }: PageProps<"/[lang]/forge/trinkets">) {
  return <ForgePage category="trinket" searchParams={searchParams} />;
}
