import type { Metadata } from "next";
import { BestiaryPage, bestiaryMetadata } from "./bestiary-page";
import { CREATURE_IDS } from "./creatures";

/** La portada del tomo es la página de su primera criatura: `/es/bestiario`. */
const FIRST = CREATURE_IDS[0];

export function generateMetadata(): Promise<Metadata> {
  return bestiaryMetadata(FIRST);
}

export default function Page() {
  return <BestiaryPage id={FIRST} />;
}
