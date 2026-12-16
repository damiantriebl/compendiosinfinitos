import { href, type Locale } from "@repo/i18n";
import { Card, CardDescription, CardHeader, CardTitle } from "@repo/ui/components/card";
import Image from "next/image";
import Link from "next/link";
import type { SimilarCharacter } from "../../../lib/library";
import { portraitBustUrl, sharedPortraitUrl } from "../../../lib/portraits";
import { CharactersIcon } from "../_compendium/tome-icons";
import type { Dictionary } from "../dictionaries";
import { describeCharacter } from "../library/describe";

interface SimilarCharactersProps {
  characters: SimilarCharacter[];
  locale: Locale;
  dict: Dictionary["characters"]["similar"];
  libraryDict: Dictionary["library"];
}

/**
 * «Personajes parecidos», debajo de la hoja de un personaje guardado. Los míos se abren en su hoja; los publicados por
 * otros, en su link compartido (solo lectura). Sin sugerencias no se muestra nada.
 */
export function SimilarCharacters({ characters, locale, dict, libraryDict }: SimilarCharactersProps) {
  if (!characters.length) return null;
  return (
    <section aria-labelledby="similar-characters" className="ci-container pt-6 pb-14">
      <h2 id="similar-characters" className="display ci-h2 m-0">
        {dict.title}
      </h2>
      <p className="m-0 mt-2 mb-6 max-w-[60ch] text-[17px] text-ink-soft">{dict.lede}</p>
      <ul className="m-0 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {characters.map((character) => {
          const target = character.mine
            ? href(locale, `/characters/${character.id}`)
            : href(locale, `/shared/${character.share_token}`);
          // Los ajenos no traen id: su retrato sale por el link compartido (la lámina entera, recortada arriba).
          const portrait = character.portrait
            ? character.mine
              ? portraitBustUrl(character.id, character.portrait.version)
              : sharedPortraitUrl(character.share_token)
            : null;
          return (
            <li key={character.id ?? character.share_token}>
              <Card className="h-full px-6 pt-6 pb-5">
                <CardHeader className="flex-1">
                  <div className="flex w-full items-center justify-between gap-3">
                    {portrait ? (
                      // Sin optimizar: las rutas de retrato piden la sesión del visitante o el token (ver `SheetPortrait`).
                      <Image
                        src={portrait}
                        alt=""
                        width={72}
                        height={72}
                        unoptimized
                        className="block size-18 border border-ink/20 bg-paper object-cover object-top p-0.5"
                      />
                    ) : (
                      <span className="block size-9 text-ink">
                        <CharactersIcon />
                      </span>
                    )}
                    <span className={`typed-label ${character.mine ? "text-ink-soft" : "text-oxblood"}`}>
                      {character.mine ? dict.mine : dict.published}
                    </span>
                  </div>
                  <CardTitle className="text-[26px]">
                    <Link href={target} className="text-ink no-underline hover:text-oxblood">
                      {character.name}
                    </Link>
                  </CardTitle>
                  <CardDescription>{describeCharacter(character, locale, libraryDict)}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
