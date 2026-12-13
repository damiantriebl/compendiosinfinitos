import type { Locale } from "@repo/i18n";
import { CLASSES, SPECIES } from "@repo/rules";
import type { CharacterDetails } from "../../../lib/library";
import type { Dictionary } from "../dictionaries";

/**
 * "Enana · Guerrera, nivel 3" o "Elfo · Mago / Pícaro, nivel 7", con los nombres en el idioma de la página. Lo usan la
 * biblioteca y los «personajes parecidos».
 */
export function describeCharacter({ species, class_ids, level }: CharacterDetails, locale: Locale, dict: Dictionary["library"]) {
  const speciesName = SPECIES[species as keyof typeof SPECIES]?.name[locale] ?? species;
  const classNames = class_ids.map((c) => CLASSES[c as keyof typeof CLASSES]?.name[locale] ?? c).join(" / ");
  return `${speciesName} · ${classNames}, ${dict.level.replace("{n}", String(level))}`;
}
