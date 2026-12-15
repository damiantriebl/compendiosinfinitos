import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BestiaryPage, bestiaryMetadata } from "../bestiary-page";
import { CREATURE_IDS, isCreatureId, type CreatureId } from "../creatures";

/**
 * La página de cada criatura después de la primera: `/es/bestiario/cenizo`. El segmento es el id canónico
 * (`ashwalker`), que el proxy traduce con `SEGMENTS` (`@repo/i18n`).
 *
 * Es un segmento dinámico, pero cerrado: se generan en el build las criaturas que existen y cualquier otra da 404. La
 * primera no está acá: su página es la portada del tomo (`../page.tsx`).
 */
export const dynamicParams = false;

const OTHERS: readonly CreatureId[] = CREATURE_IDS.slice(1);

export function generateStaticParams() {
  return OTHERS.map((creature) => ({ creature }));
}

async function readCreature(params: PageProps<"/[lang]/bestiary/[creature]">["params"]): Promise<CreatureId> {
  const { creature } = await params;
  if (!isCreatureId(creature) || !OTHERS.includes(creature)) notFound();
  return creature;
}

export async function generateMetadata({ params }: PageProps<"/[lang]/bestiary/[creature]">): Promise<Metadata> {
  return bestiaryMetadata(await readCreature(params));
}

export default async function CreaturePage({ params }: PageProps<"/[lang]/bestiary/[creature]">) {
  return <BestiaryPage id={await readCreature(params)} />;
}
