import type { ReactNode } from "react";

import { ArcanaIcon, BestiaryIcon, CharactersIcon, FeatsIcon, ForgeIcon, HerbariumIcon } from "./tome-icons";

/** Id canónico del tomo: es su segmento de ruta (su carpeta estática en `app/[lang]/`) y su clave en el diccionario. */
export type TomeId = "characters" | "forge" | "herbarium" | "arcana" | "feats" | "bestiary";

/**
 * Lo fijo de cada tomo. El nombre, la descripción y el contenido están en el diccionario
 * (`dict.tomes[id]`); el link se arma con `href(locale, "/" + id)`.
 */
export interface Tome {
  id: TomeId;
  icon: ReactNode;
  /** El tomo principal del compendio: va primero y con más presencia. */
  featured?: boolean;
  /** Tiene página propia en vez de la genérica «en preparación» (`TomePage` de `tome-page.tsx`). */
  hasOwnPage?: boolean;
}

/**
 * Lo común de los íconos de línea de las secciones (`forge-icons.tsx`): un dibujo de línea de 1,5 sobre 48×48,
 * del color del texto. Ocupan todo su contenedor: el tamaño lo da quien los pone (`size-8`).
 */
export const ICON_STROKE = {
  viewBox: "0 0 48 48",
  width: "100%",
  height: "100%",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export const TOMES: Tome[] = [
  {
    id: "characters",
    featured: true,
    hasOwnPage: true,
    icon: <CharactersIcon />,
  },
  {
    id: "forge",
    // Cinco pestañas, una por categoría (`docs/specs/forge.md`): `app/[lang]/forge/forge-page.tsx`.
    hasOwnPage: true,
    icon: <ForgeIcon />,
  },
  {
    id: "herbarium",
    // Es una pestaña de Arcana: su página redirige ahí (`docs/specs/herbarium.md`).
    hasOwnPage: true,
    icon: <HerbariumIcon />,
  },
  {
    id: "arcana",
    // Tarjetas de conjuros del usuario (`docs/specs/user-cards.md`).
    hasOwnPage: true,
    icon: <ArcanaIcon />,
  },
  {
    id: "feats",
    // Tarjetas de dotes del usuario (`docs/specs/user-cards.md`).
    hasOwnPage: true,
    icon: <FeatsIcon />,
  },
  {
    id: "bestiary",
    // Una criatura por página: `app/[lang]/bestiary/bestiary-page.tsx`.
    hasOwnPage: true,
    icon: <BestiaryIcon />,
  },
];

/** Tomos que todavía no tienen contenido propio y usan la página genérica (`TomePage`). */
export const TOMES_WITH_GENERIC_PAGE = TOMES.filter((t) => !t.hasOwnPage);
