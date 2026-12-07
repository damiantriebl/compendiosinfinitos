import { href } from "@repo/i18n";
import Link from "next/link";
import { TOMES } from "../_compendium/tomes";
import { getDictionary, getLocale } from "../dictionaries";

/** Las secciones de Arcana: cada una es su ruta y su página (`docs/specs/herbarium.md`, decisión 1). */
const SECTIONS = [
  { key: "spells", path: "/arcana", tome: "arcana" },
  { key: "herbarium", path: "/arcana/herbarium", tome: "herbarium" },
] as const;

export type ArcanaSection = (typeof SECTIONS)[number]["key"];

/**
 * El selector de la cabecera de Arcana: Conjuros y Herbolario, dos opciones grandes una al lado de la otra. Son links,
 * no estado del cliente: la elegida lleva `aria-current="page"`. Va en el `aside` de `TomeHero`.
 */
export async function ArcanaTabs({ current }: { current: ArcanaSection }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.arcanaTabs;
  return (
    <nav aria-label={t.label}>
      <ul className="m-0 grid grid-cols-2 gap-3 p-0 lg:w-[460px]">
        {SECTIONS.map(({ key, path, tome }) => {
          const selected = key === current;
          return (
            <li key={key} className="flex min-w-0 list-none">
              <Link
                href={href(locale, path)}
                aria-current={selected ? "page" : undefined}
                className={`flex w-full min-w-0 flex-col gap-2 border px-3 sm:px-4 pt-3.5 pb-3 text-ink no-underline transition-colors hover:border-oxblood focus-visible:border-oxblood ${
                  selected ? "border-oxblood bg-paper shadow-[inset_0_-3px_0_var(--color-oxblood)]" : "border-sepia/60 bg-paper/50"
                }`}
              >
                <span className="flex min-w-0 flex-col items-start gap-1.5 min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-2">
                  <span className={`block size-6 shrink-0 sm:size-8 ${selected ? "text-oxblood" : ""}`}>{TOMES.find((x) => x.id === tome)?.icon}</span>
                  <span className="display min-w-0 text-[clamp(16px,4.2vw,22px)] leading-none uppercase">{t[key]}</span>
                </span>
                <span className="text-[15px] leading-snug text-ink-soft">{t[`${key}Line`]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
