import { href, readEditParam, readViewParam } from "@repo/i18n";
import { CLASSES } from "@repo/rules";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import type { Metadata } from "next";
import { getSessionUser } from "../../../lib/auth/server";
import { parseCardParam, SPELLCASTING_CLASSES, type SpellCard } from "../../../lib/cards";
import { TomeHero } from "../_compendium/tome-page";
import { getDictionary, getLocale, pageMetadata } from "../dictionaries";
import { listSpells, readCard } from "./actions";
import { ArcanaTabs } from "./arcana-tabs";
import {
  ApiDownNotice,
  FilterForm,
  first,
  NEEDS_SESSION,
  parseOrigin,
  redirectMisplacedParam,
  SignInNotice,
  toRow,
} from "./browser-page";
import { CardBrowser, type CardSection } from "./card-browser";
import type { CardTarget } from "./card-view";

export async function generateMetadata(): Promise<Metadata> {
  const { tomes } = await getDictionary();
  return pageMetadata("/arcana", { title: tomes.arcana.name, description: tomes.arcana.description });
}

/** Lee `?nivel=` (0–9); cualquier otra cosa es «todos». */
function parseLevel(raw: string | undefined): number | undefined {
  if (!raw || !/^\d$/.test(raw)) return undefined;
  return Number(raw);
}

/**
 * Arcana: el buscador de conjuros (`docs/specs/user-cards.md`). Junta la SRD, los publicados por la comunidad, mis
 * favoritos y los míos, con filtros de nombre, clase, nivel y origen en un formulario GET (`?q=&clase=&nivel=&origen=`):
 * la lista se puede compartir y funciona sin JS. `?ver=spell-21` abre un conjuro para leerlo; `?editar=spell-1000003`,
 * uno propio en el editor. Un parámetro de dote (link viejo) redirige al tomo de Dotes, y uno del herbolario, a su pestaña.
 * En la cabecera, el selector pasa a Herbolario (`docs/specs/herbarium.md`).
 */
export default async function ArcanaPage({ searchParams }: PageProps<"/[lang]/arcana">) {
  const [search, locale, dict, user] = await Promise.all([searchParams, getLocale(), getDictionary(), getSessionUser()]);
  const t = dict.spells;

  const wanted = parseCardParam(readEditParam(search));
  const viewed = parseCardParam(readViewParam(search));
  redirectMisplacedParam("spell", locale, wanted, viewed);

  const q = first(search.q)?.trim() ?? "";
  const rawClass = first(search.clase);
  const classId = SPELLCASTING_CLASSES.find((c) => c === rawClass);
  const level = parseLevel(first(search.nivel));
  const origin = parseOrigin(first(search.origen));
  const signedIn = user !== null;
  const needsSignIn = !signedIn && NEEDS_SESSION.includes(origin);

  const [spells, viewedCard, editedCard] = await Promise.all([
    needsSignIn ? [] : listSpells({ q, classId, level, origin }, locale),
    viewed ? readCard("spell", viewed.id, locale) : null,
    wanted ? readCard("spell", wanted.id, locale) : null,
  ]);
  const initialView: CardTarget | null =
    viewed && viewedCard ? { kind: "spell", id: viewed.id, name: viewedCard.name, card: viewedCard as SpellCard } : null;
  // Solo se edita una tarjeta propia.
  const initialEdit = editedCard?.mine ? { kind: "spell" as const, card: editedCard as SpellCard } : null;

  // La API ordena por nivel y después por id: alcanza con cortar donde cambia el nivel.
  const sections: CardSection[] = [];
  for (const s of spells ?? []) {
    if (!("level" in s)) continue;
    const key = String(s.level);
    let section = sections.at(-1);
    if (section?.key !== key) {
      section = { key, title: s.level === 0 ? t.cantrips : dict.cards.levelN.replace("{n}", key), rows: [] };
      sections.push(section);
    }
    const school = dict.cards.schools[s.school as keyof typeof dict.cards.schools] ?? s.school;
    section.rows.push(toRow(s, school));
  }
  const filtered = Boolean(q || classId || level !== undefined || origin !== "todos");
  const base = href(locale, "/arcana");

  let body;
  if (needsSignIn) {
    body = <SignInNotice locale={locale} text={t.signInForOrigin} dict={dict.cards} />;
  } else if (spells === null) {
    body = <ApiDownNotice text={t.apiDown} retry={t.retry} retryHref={base} />;
  } else {
    body = (
      <CardBrowser
        // Una lista nueva (otros filtros) arranca sin estrellas pendientes.
        key={`${q}|${classId}|${level}|${origin}`}
        kind="spell"
        basePath="/arcana"
        sections={sections}
        initialView={initialView}
        initialEdit={initialEdit}
        signedIn={signedIn}
        locale={locale}
        dict={dict.cards}
        labels={t}
      />
    );
  }

  return (
    <main>
      <TomeHero id="arcana" lede={t.lede} aside={<ArcanaTabs current="spells" />} />
      <div className="ci-container mt-9">
        <FilterForm action={base} idPrefix="spells" q={q} origin={origin} filtered={filtered} labels={t}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="spells-class">{t.classLabel}</Label>
            <NativeSelect id="spells-class" name="clase" defaultValue={classId ?? ""}>
              <NativeSelectOption value="">{t.anyClass}</NativeSelectOption>
              {SPELLCASTING_CLASSES.map((c) => (
                <NativeSelectOption key={c} value={c}>
                  {CLASSES[c].name[locale]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="spells-level">{t.levelLabel}</Label>
            <NativeSelect id="spells-level" name="nivel" defaultValue={level === undefined ? "" : String(level)}>
              <NativeSelectOption value="">{t.anyLevel}</NativeSelectOption>
              {Array.from({ length: 10 }, (_, n) => (
                <NativeSelectOption key={n} value={n}>
                  {n === 0 ? dict.cards.cantrip : dict.cards.levelN.replace("{n}", String(n))}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </FilterForm>
        {body}
      </div>
    </main>
  );
}
