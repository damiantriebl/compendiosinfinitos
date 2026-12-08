import { TomeTabs } from "../_compendium/tome-tabs";
import { TOMES, type TomeId } from "../_compendium/tomes";
import { getDictionary, getLocale } from "../dictionaries";

/** Las secciones de Arcana, en orden: cada una es su ruta y su página (`docs/specs/herbarium.md`, decisión 1). */
const SECTIONS = {
  spells: { path: "/arcana", tome: "arcana" },
  herbarium: { path: "/arcana/herbarium", tome: "herbarium" },
} as const satisfies Record<string, { path: string; tome: TomeId }>;

export type ArcanaSection = keyof typeof SECTIONS;

const KEYS = Object.keys(SECTIONS) as ArcanaSection[];

/**
 * El selector de la cabecera de Arcana: Conjuros y Herbolario, dos opciones grandes una al lado de la otra
 * (`TomeTabs` en su forma `aside`). Va en el `aside` de `TomeHero`.
 */
export async function ArcanaTabs({ current }: { current: ArcanaSection }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.arcanaTabs;
  const sections = KEYS.map((key) => ({
    path: SECTIONS[key].path,
    icon: TOMES.find((x) => x.id === SECTIONS[key].tome)?.icon,
    name: t[key],
    line: t[`${key}Line`],
  }));
  return <TomeTabs variant="aside" label={t.label} sections={sections} current={SECTIONS[current].path} locale={locale} />;
}
