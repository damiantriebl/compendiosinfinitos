import { Card } from "@repo/ui/components/card";
import type { MonsterStatBlock } from "@repo/rules";
import Image from "next/image";
import { abilityNames } from "../../../lib/bestiary";
import { Waves } from "../_compendium/decorations";
import { getDictionary, getLocale } from "../dictionaries";
import { CREATURE_LORE, type CreatureText, type RollTableText } from "./creatures";
import { StatBlock } from "./stat-block";

/**
 * La página de una criatura con relato (la Farolera, el Cenizo), armada como la doble página de un manual abierto:
 *
 * - a la izquierda, quién es: lámina, relato, primera tabla de tirada y cita;
 * - a la derecha, cómo se juega: encuentro, segunda tabla y ficha.
 *
 * El nombre y la ficha salen de la base (`block`, ya calculado con `monsterStatBlock`); el relato, del diccionario.
 * El diseño sale del lienzo de Design «Bestiario — Compendios Infinitos».
 */
export async function CreatureSpread({ id, block }: { id: number; block: MonsterStatBlock }) {
  const lore = CREATURE_LORE[id];
  if (!lore) throw new Error(`bestiary: la criatura ${id} no tiene relato.`);
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.bestiary;
  const text: CreatureText = t.creatures[lore.key];
  const { plate } = lore;

  // Cada criatura con relato ocupa dos páginas del libro, en el orden de sus ids: la primera, la 1 y la 2.
  const folio = Object.keys(CREATURE_LORE).map(Number).indexOf(id) * 2 + 1;
  const landscape = plate.width > plate.height;
  const [firstTable, secondTable] = text.tables;

  return (
    <Card surface="torn" className="mt-6">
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
                    {block.name}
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
            <span>{folio}</span> {block.name}
          </p>
        </div>

        <div className="ci-spread__page">
          <div className="ci-spread__body">
            <section className="flex flex-col gap-3">
              <h3 className="ci-rubric">{text.encounter.title}</h3>
              <p className="text-[17px] leading-normal text-pretty">{text.encounter.text}</p>
            </section>

            {secondTable && <RollTable table={secondTable} />}

            <StatBlock block={block} labels={t.labels} label={t.statBlock.replace("{name}", block.name)} abilities={abilityNames(locale)} />
          </div>
          <p aria-hidden="true" className="ci-spread__folio ci-spread__folio--right">
            {block.name} <span>{folio + 1}</span>
          </p>
        </div>
      </article>
    </Card>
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
