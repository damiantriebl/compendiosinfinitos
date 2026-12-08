import type { Metadata } from "next";
import { ForgePage, forgeMetadata } from "../forge-page";

export function generateMetadata(): Promise<Metadata> {
  return forgeMetadata("magic");
}

/** La pestaña Objetos mágicos de la Forja: `/es/forja/objetos-magicos`. */
export default function ForgeMagicItemsPage({ searchParams }: PageProps<"/[lang]/forge/magic-items">) {
  return <ForgePage category="magic" searchParams={searchParams} />;
}
