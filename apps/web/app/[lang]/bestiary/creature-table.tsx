import { href, type Locale } from "@repo/i18n";
import { CREATURE_TYPES, creatureKind, SIZES } from "@repo/rules";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { abilityNames, creaturePath, type MonsterSummary, type Order } from "../../../lib/bestiary";
import type { Dictionary } from "../dictionaries";
import { CreatureRow, type RowLabels } from "./creature-row";

type Labels = Dictionary["bestiary"];

/** El tipo en el idioma de la página, con el subtipo entre paréntesis: «Dragón (Metálico)». Uno fuera de tabla, tal cual. */
function typeName(monster: MonsterSummary, locale: Locale): string {
  const name = CREATURE_TYPES[monster.type as keyof typeof CREATURE_TYPES]?.name[locale] ?? monster.type;
  return monster.tag ? `${name} (${monster.tag})` : name;
}

const sizeName = (size: string, locale: Locale) => SIZES[size as keyof typeof SIZES]?.name[locale] ?? size;

/**
 * La fila como frase para el lector de pantalla: «Dragón azul joven, VD 9, dragón grande (cromático), CA 18, PG 152».
 * Tipo, tamaño y subtipo salen de `creatureKind`, con el orden y la concordancia de la línea del bloque («bestia
 * diminuta»). El listado no trae el enjambre ni el segundo tamaño, así que la fila no los dice: el Enjambre de
 * murciélagos es «bestia grande» y no «enjambre grande de bestias diminutas».
 */
function rowSummary(monster: MonsterSummary, locale: Locale, t: Labels): string {
  const values: Record<string, string> = {
    name: monster.name,
    cr: monster.cr,
    kind: creatureKind({ type: monster.type, size: monster.size, tag: monster.tag ?? undefined }, locale).text
      .toLocaleLowerCase(locale),
    ac: String(monster.ac),
    hp: String(monster.hp),
  };
  return t.rowSummary.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

interface Group {
  /** «VD 10»; sin título cuando el orden no es por VD. */
  title?: string;
  monsters: MonsterSummary[];
}

/** Con orden por VD, un grupo cada vez que cambia el VD (la API ya los manda ordenados); con otro orden, uno solo. */
function groupsOf(monsters: MonsterSummary[], order: Order, t: Labels): Group[] {
  if (order !== "vd" && order !== "-vd") return [{ monsters }];
  const groups: Group[] = [];
  for (const monster of monsters) {
    const title = t.crGroup.replace("{cr}", monster.cr);
    const group = groups.at(-1);
    if (group?.title === title) group.monsters.push(monster);
    else groups.push({ title, monsters: [monster] });
  }
  return groups;
}

/**
 * El listado: una fila `<details>` por criatura (un `<details>` no puede ser una fila de `<table>`), con los
 * encabezados de columna como una fila visual alineada con la misma grilla. Abrir una fila pide su ficha
 * (`CreatureRow`); el link a la página de la criatura ya viene del servidor: así anda sin JavaScript y lo siguen los
 * buscadores.
 */
export function CreatureTable({ monsters, order, locale, t }: { monsters: MonsterSummary[]; order: Order; locale: Locale; t: Labels }) {
  const rowLabels: RowLabels = { labels: t.labels, statBlock: t.statBlock, loading: t.loading, loadError: t.loadError, retry: t.retry };
  const abilities = abilityNames(locale);
  return (
    <div className="ci-bestiary">
      <div aria-hidden="true" className="ci-bestiary__columns">
        <span>{t.columns.cr}</span>
        <span>{t.columns.name}</span>
        <span>{t.columns.type}</span>
        <span className="ci-bestiary__wide">{t.columns.size}</span>
        <span className="ci-bestiary__wide ci-bestiary__number">{t.columns.ac}</span>
        <span className="ci-bestiary__wide ci-bestiary__number">{t.columns.hp}</span>
      </div>
      {groupsOf(monsters, order, t).map((group, i) => (
        <section key={group.title ?? i} className="ci-bestiary__group">
          {group.title && <h2 className="ci-bestiary__group-title">{group.title}</h2>}
          {group.monsters.map((monster) => (
            <CreatureRow
              key={monster.id}
              id={monster.id}
              locale={locale}
              labels={rowLabels}
              abilities={abilities}
              summary={
                <summary aria-label={rowSummary(monster, locale, t)}>
                  <span className="ci-bestiary__number">{monster.cr}</span>
                  <span className="ci-bestiary-row__name">{monster.name}</span>
                  <span>{typeName(monster, locale)}</span>
                  <span className="ci-bestiary__wide">{sizeName(monster.size, locale)}</span>
                  <span className="ci-bestiary__wide ci-bestiary__number">{monster.ac}</span>
                  <span className="ci-bestiary__wide ci-bestiary__number">{monster.hp}</span>
                </summary>
              }
            >
              <Link href={href(locale, creaturePath(monster.id, monster.name))} className="ci-bestiary-row__link">
                {t.fullPage}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </CreatureRow>
          ))}
        </section>
      ))}
    </div>
  );
}
