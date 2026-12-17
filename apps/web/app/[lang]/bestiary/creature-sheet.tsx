import { Card } from "@repo/ui/components/card";
import type { MonsterStatBlock } from "@repo/rules";
import { abilityNames } from "../../../lib/bestiary";
import { getDictionary, getLocale } from "../dictionaries";
import { StatBlock } from "./stat-block";

/**
 * La página de una criatura sin relato (las de la SRD): una hoja sola con el aspecto del libro, el mismo papel y la
 * misma página que la doble (`ci-spread__page`), sin la canaleta y centrada. Arriba, el nombre y la línea del bloque
 * («Dragón grande, legal malvado»); abajo, la ficha, sin su cabecera para no repetirlos.
 */
export async function CreatureSheet({ block }: { block: MonsterStatBlock }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.bestiary;
  return (
    <Card surface="torn" className="mx-auto mt-6 max-w-230">
      <article aria-labelledby="creature-name" className="ci-spread__page">
        <div className="ci-spread__body">
          <div>
            <h2 id="creature-name" className="display ci-creature__name">
              {block.name}
            </h2>
            <p className="ci-creature__epithet">{block.line}</p>
          </div>
          <StatBlock
            block={block}
            labels={t.labels}
            label={t.statBlock.replace("{name}", block.name)}
            abilities={abilityNames(locale)}
            head={false}
          />
        </div>
      </article>
    </Card>
  );
}
