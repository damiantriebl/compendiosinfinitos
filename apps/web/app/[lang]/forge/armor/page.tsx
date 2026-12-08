import type { Metadata } from "next";
import { ForgePage, forgeMetadata } from "../forge-page";

export function generateMetadata(): Promise<Metadata> {
  return forgeMetadata("armor");
}

/** La pestaña Armaduras de la Forja: `/es/forja/armaduras`. */
export default function ForgeArmorPage({ searchParams }: PageProps<"/[lang]/forge/armor">) {
  return <ForgePage category="armor" searchParams={searchParams} />;
}
