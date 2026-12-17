import { href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { abilityNames } from "../../../lib/bestiary";
import { Waves } from "../_compendium/decorations";
import { TomeHero } from "../_compendium/tome-page";
import { TomeTabs } from "../_compendium/tome-tabs";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { CREATURE_IDS, CREATURES, creaturePath, creatureStatBlock, type CreatureId, type CreatureText, type RollTableText } from "./creatures";
import { StatBlock } from "./stat-block";

/**
 * El Bestiario: una criatura por página, armada como la doble página de un manual abierto.
 *
 * - arriba, la cabecera del tomo con el índice de criaturas (`TomeTabs` en fila): cada tarjeta es un link a su página;
 * - la hoja: a la izquierda quién es (lámina, relato, primera tabla de tirada y cita); a la derecha cómo se juega
 *   (encuentro, segunda tabla y ficha);
 * - abajo, los links para pasar de página.
 *
 * La primera criatura es `/bestiary`; las demás, `/bestiary/[creature]`. El diseño sale del lienzo de Design
 * «Bestiario — Compendios Infinitos».
 */

/** La metadata de la página de una criatura: su nombre, el comienzo de su relato y la URL en cada idioma. */
export async function bestiaryMetadata(id: CreatureId): Promise<Metadata> {
  const dict = await getDictionary();
  const text: CreatureText = dict.bestiary.creatures[id];
  return pageMetadata(creaturePath(id), { title: `${text.name} — ${dict.tomes.bestiary.name}`, description: text.lore[0] });
}

export async function BestiaryPage({ id }: { id: CreatureId }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.bestiary;
  const text: CreatureText = t.creatures[id];
  const { plate } = CREATURES[id];
  const block = creatureStatBlock(id, text, locale);

  const index = CREATURE_IDS.indexOf(id);
  const previous = CREATURE_IDS[index - 1];
  const next = CREATURE_IDS[index + 1];
  // Cada criatura ocupa dos páginas del libro: la primera, la 1 y la 2.
  const folio = index * 2 + 1;

  const sections = CREATURE_IDS.map((creature) => {
    const name: CreatureText = t.creatures[creature];
    return {
      path: creaturePath(creature),
      icon: CREATURES[creature].icon,
      name: name.name,
      line: `${name.kind} · ${t.labels.cr} ${CREATURES[creature].stats.cr}`,
    };
  });

  const landscape = plate.width > plate.height;
  const [firstTable, secondTable] = text.tables;
  const pagerLink = buttonVariants({ variant: "link", size: "inline", className: "gap-2.5 text-[19px]" });

  return (
    <main>
      <TomeHero
        id="bestiary"
        lede={t.lede}
        below={<TomeTabs variant="row" label={t.indexLabel} sections={sections} current={creaturePath(id)} locale={locale} />}
      />

      <div className="ci-container">
        <Card surface="torn" className="mt-9">
          <article aria-labelledby="creature-name" className="ci-spread">
            <Waves orientation="vertical" className="ci-spread__gutter" />

            <div className="ci-spread__page">
              <div className="ci-spread__body">
                <div className={landscape ? "ci-creature ci-creature--landscape" : "ci-creature"}>
                  {/* El texto va primero en el documento (el nombre antes que la lámina); la grilla pone la lámina
                      a la izquierda, o arriba si es apaisada. */}
                  <div className="ci-creature__text">
                    <div>
                      <h2 id="creature-name" className="display ci-creature__name">
                        {text.name}
                      </h2>
                      <p className="ci-creature__epithet">{text.epithet}</p>
                    </div>
                    <p className="ci-creature__facts">
                      <strong>{t.habitat}:</strong> {text.habitat}; <strong>{t.treasure}:</strong> {text.treasure}
                    </p>
                    <div className="ci-creature__lore">
                      {text.lore.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  </div>
                  <figure className="ci-creature__plate">
                    <Image
                      src={plate.src}
                      width={plate.width}
                      height={plate.height}
                      sizes={landscape ? "(max-width: 700px) 90vw, 520px" : "(max-width: 560px) 60vw, 340px"}
                      alt={text.plateAlt}
                      // Es la imagen principal de la página: sin carga diferida.
                      loading="eager"
                    />
                  </figure>
                </div>

                {firstTable && <RollTable table={firstTable} />}

                <figure className="ci-quote">
                  <blockquote className="typed">{text.quote.text}</blockquote>
                  <figcaption className="typed">— {text.quote.source}</figcaption>
                </figure>
              </div>
              <p aria-hidden="true" className="ci-spread__folio">
                <span>{folio}</span> {text.name}
              </p>
            </div>

            <div className="ci-spread__page">
              <div className="ci-spread__body">
                <section className="flex flex-col gap-3">
                  <h3 className="ci-rubric">{text.encounter.title}</h3>
                  <p className="text-[17px] leading-normal text-pretty">{text.encounter.text}</p>
                </section>

                {secondTable && <RollTable table={secondTable} />}

                <StatBlock block={block} labels={t.labels} label={t.statBlock.replace("{name}", text.name)} abilities={abilityNames(locale)} />
              </div>
              <p aria-hidden="true" className="ci-spread__folio ci-spread__folio--right">
                {text.name} <span>{folio + 1}</span>
              </p>
            </div>
          </article>
        </Card>

        <nav aria-label={t.pagerLabel} className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          {previous ? (
            <Link href={href(locale, creaturePath(previous))} className={pagerLink}>
              <ArrowLeft aria-hidden="true" />
              {t.previous}: {(t.creatures[previous] as CreatureText).name}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={href(locale, creaturePath(next))} className={pagerLink}>
              {t.next}: {(t.creatures[next] as CreatureText).name}
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </nav>
      </div>
    </main>
  );
}

/** Tabla de tirada: el dado en la primera columna y un resultado por fila. */
function RollTable({ table }: { table: RollTableText }) {
  return (
    <table className="ci-roll-table">
      <caption>{table.title}</caption>
      <thead>
        <tr>
          <th scope="col">{table.die}</th>
          <th scope="col">{table.heading}</th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, i) => (
          <tr key={row}>
            <td>{i + 1}</td>
            <td>{row}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
