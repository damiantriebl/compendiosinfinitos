import type { Metadata } from "next";
import { ForgePage, forgeMetadata } from "../forge-page";

export function generateMetadata(): Promise<Metadata> {
  return forgeMetadata("gear");
}

/** La pestaña Objetos no mágicos de la Forja: `/es/forja/objetos-no-magicos`. */
export default function ForgeGearPage({ searchParams }: PageProps<"/[lang]/forge/gear">) {
  return <ForgePage category="gear" searchParams={searchParams} />;
}
