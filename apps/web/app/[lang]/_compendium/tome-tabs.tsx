import { href, type Locale } from "@repo/i18n";
import Link from "next/link";
import type { ReactNode } from "react";

/** Una sección de un tomo: una página propia, con su ruta. */
export interface TomeSection<P extends string = string> {
  /** Ruta canónica (`/arcana/herbarium`): el link es `href(locale, path)`. Identifica a la sección. */
  path: P;
  /** Un ícono de línea, como los de los tomos (`TOMES[n].icon`, `FORGE_ICONS`). */
  icon: ReactNode;
  name: string;
  /** Una línea debajo del nombre. */
  line: string;
}

export interface TomeTabsProps<P extends string> {
  /** El nombre del `<nav>`: «Secciones de Arcana». */
  label: string;
  /** En orden. */
  sections: readonly TomeSection<P>[];
  /** La ruta de esta página: su sección lleva `aria-current="page"`. */
  current: P;
  locale: Locale;
  /**
   * - `aside`: dos opciones grandes, una al lado de la otra, para el `aside` de `TomeHero` (Arcana).
   * - `row`: una tarjeta por sección en una fila a todo el ancho (la Forja). En pantallas angostas la fila se desplaza en
   *   horizontal, tarjeta por tarjeta.
   */
  variant: "aside" | "row";
}

/**
 * El selector de secciones de un tomo: cada opción es un link a su página, no estado del cliente. La elegida lleva
 * `aria-current="page"`, el borde oxblood y la sombra de abajo; las otras, el borde sepia sobre el papel a medias.
 */
export function TomeTabs<P extends string>({ variant, ...props }: TomeTabsProps<P>) {
  return variant === "aside" ? <AsideTabs {...props} /> : <RowTabs {...props} />;
}

type VariantProps<P extends string> = Omit<TomeTabsProps<P>, "variant">;

const CARD_SELECTED = "border-oxblood bg-paper shadow-[inset_0_-3px_0_var(--color-oxblood)]";
const CARD_IDLE = "border-sepia/60 bg-paper/50";

/** Dos columnas que se estiran en pantallas angostas y miden 460px al lado del título. */
function AsideTabs<P extends string>({ label, sections, current, locale }: VariantProps<P>) {
  return (
    <nav aria-label={label}>
      <ul className="m-0 grid grid-cols-2 gap-3 p-0 lg:w-[460px]">
        {sections.map(({ path, icon, name, line }) => {
          const selected = path === current;
          return (
            <li key={path} className="flex min-w-0 list-none">
              <Link
                href={href(locale, path)}
                aria-current={selected ? "page" : undefined}
                className={`flex w-full min-w-0 flex-col gap-2 border px-3 sm:px-4 pt-3.5 pb-3 text-ink no-underline transition-colors hover:border-oxblood focus-visible:border-oxblood ${
                  selected ? CARD_SELECTED : CARD_IDLE
                }`}
              >
                <span className="flex min-w-0 flex-col items-start gap-1.5 min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-2">
                  <span className={`block size-6 shrink-0 sm:size-8 ${selected ? "text-oxblood" : ""}`}>{icon}</span>
                  <span className="display min-w-0 text-[clamp(16px,4.2vw,22px)] leading-none uppercase">{name}</span>
                </span>
                <span className="text-[15px] leading-snug text-ink-soft">{line}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Una fila a todo el ancho: desde `xl`, una columna igual por sección; más angosta, las tarjetas tienen un ancho fijo
 * y la fila se desplaza con scroll-snap. El texto se parte en renglones, nunca se corta. El margen negativo deja lugar
 * al anillo de foco, que el desplazamiento recortaría.
 */
function RowTabs<P extends string>({ label, sections, current, locale }: VariantProps<P>) {
  return (
    <nav aria-label={label} className="w-full min-w-0">
      <ul className="-m-1 flex snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:thin] xl:grid xl:auto-cols-fr xl:grid-flow-col xl:overflow-x-visible">
        {sections.map(({ path, icon, name, line }) => {
          const selected = path === current;
          return (
            <li
              key={path}
              // La fila arranca desplazada hasta la pestaña actual (`scroll-initial-target`, sin JS): en un teléfono,
              // «Objetos mágicos» se ve marcada sin tener que buscarla. Donde no se soporta, arranca en la primera.
              className={`flex w-[clamp(184px,62vw,248px)] shrink-0 snap-start list-none xl:w-auto xl:min-w-0 ${
                selected ? "[scroll-initial-target:nearest]" : ""
              }`}
            >
              <Link
                href={href(locale, path)}
                aria-current={selected ? "page" : undefined}
                className={`flex w-full min-w-0 flex-col gap-2 border px-4 pt-3.5 pb-3 text-ink no-underline transition-colors hover:border-oxblood focus-visible:border-oxblood ${
                  selected ? CARD_SELECTED : CARD_IDLE
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={`block size-7 shrink-0 sm:size-8 ${selected ? "text-oxblood" : ""}`}>{icon}</span>
                  <span className="display min-w-0 text-[clamp(17px,1.6vw,22px)] leading-[1.05] text-balance uppercase">{name}</span>
                </span>
                <span className="text-[15px] leading-snug text-pretty text-ink-soft">{line}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
