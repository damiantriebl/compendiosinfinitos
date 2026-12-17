import type { Ability, MonsterStatBlock, ResolvedAction } from "@repo/rules";
import type { AbilityNames } from "../../../lib/bestiary";
import type { Dictionary } from "../dictionaries";

type Labels = Dictionary["bestiary"]["labels"];

/**
 * Los atributos en dos tablitas de a tres: físicos a la izquierda, mentales a la derecha. Tres de a dos, como en el
 * manual impreso, no entran en una columna de la ficha (unos 250px) sin que las siglas toquen los números.
 */
const ABILITY_COLUMNS: readonly (readonly Ability[])[] = [
  ["STR", "DEX", "CON"],
  ["INT", "WIS", "CHA"],
];

/**
 * La ficha de una criatura. Recibe el bloque ya calculado por `Monster.toStatBlock`: acá solo se acomoda. El contenido
 * fluye en dos columnas cuando hay ancho (`columns` de CSS) y en una cuando no; cada dato y cada rasgo van enteros en
 * una columna.
 *
 * También se usa desde el navegador (la fila del listado que se abre): de `@repo/rules` importa solo tipos, así el
 * motor de reglas no viaja en el bundle. Las siglas de las abilities llegan por `abilities` (`abilityNames`).
 *
 * `head={false}` saca la cabecera (nombre y línea) cuando la página ya los muestra justo arriba, como la hoja sola.
 */
export function StatBlock({
  block,
  labels,
  label,
  abilities,
  head = true,
}: {
  block: MonsterStatBlock;
  labels: Labels;
  label: string;
  abilities: AbilityNames;
  head?: boolean;
}) {
  // Lo que no aplica a la criatura (sin resistencias, sin pericias) no deja una línea vacía.
  const facts = [
    [labels.skills, block.skills],
    [labels.vulnerabilities, block.vulnerabilities],
    [labels.resistances, block.resistances],
    [labels.immunities, block.immunities],
    [labels.gear, block.gear],
    [labels.senses, block.senses],
    [labels.languages, block.languages],
    [labels.cr, block.cr],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  const sections = (
    [
      [labels.traits, block.traits],
      [labels.actions, block.actions],
      [labels.bonus, block.bonus],
      [labels.reactions, block.reactions],
      [labels.legendary, block.legendary],
    ] satisfies [string, ResolvedAction[]][]
  ).filter(([, entries]) => entries.length > 0);

  return (
    <section aria-label={label} className="ci-statblock">
      {head && (
        <header className="ci-statblock__head">
          <h3 className="ci-statblock__name">{block.name}</h3>
          <p className="ci-statblock__line">{block.line}</p>
        </header>
      )}
      <div className="ci-statblock__columns">
        <div className="ci-statblock__group">
          <div className="flex flex-wrap justify-between gap-x-4">
            <p>
              <strong>{labels.ac}</strong> {block.ac}
            </p>
            <p>
              <strong>{labels.initiative}</strong> {block.initiative}
            </p>
          </div>
          <p>
            <strong>{labels.hp}</strong> {block.hp}
          </p>
          <p>
            <strong>{labels.speed}</strong> {block.speed}
          </p>
        </div>

        <div role="group" aria-label={labels.abilities} className="ci-statblock__abilities">
          {ABILITY_COLUMNS.map((pair) => (
            <table key={pair[0]}>
              <thead>
                <tr>
                  <td />
                  <td />
                  <th scope="col">{labels.mod}</th>
                  <th scope="col">{labels.save}</th>
                </tr>
              </thead>
              <tbody>
                {pair.map((ability) => (
                  <tr key={ability}>
                    <th scope="row">
                      <abbr title={abilities[ability].name}>{abilities[ability].abbr}</abbr>
                    </th>
                    <td>{block.abilities[ability].score}</td>
                    <td>{block.abilities[ability].mod}</td>
                    <td>{block.abilities[ability].save}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>

        <div className="ci-statblock__group">
          {facts.map(([name, value]) => (
            <p key={name}>
              <strong>{name}</strong> {value}
            </p>
          ))}
        </div>

        {sections.map(([title, entries]) => (
          // Sin envoltorio: el título y cada entrada son hijos directos de las columnas, así se reparten entre las dos.
          <StatSection key={title} title={title} entries={entries} />
        ))}
      </div>
    </section>
  );
}

/**
 * Una sección del bloque. Un texto con saltos de línea (las listas de conjuros: «At Will: …», «1/Day Each: …») sigue
 * en párrafos propios debajo del primero.
 */
function StatSection({ title, entries }: { title: string; entries: ResolvedAction[] }) {
  return (
    <>
      <h4 className="ci-statblock__rubric">{title}</h4>
      {entries.map((entry, i) => {
        const [first, ...rest] = entry.text.split("\n");
        return (
          <div key={`${i}-${entry.name}`} className="ci-statblock__entry">
            <p>
              <strong>
                <em>{entry.name}.</em>
              </strong>{" "}
              {first}
            </p>
            {rest.map((paragraph, j) => (
              <p key={j}>{paragraph}</p>
            ))}
          </div>
        );
      })}
    </>
  );
}
