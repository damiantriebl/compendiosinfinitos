import type { ReactNode } from "react";

/** Id canónico del tomo: es su segmento de ruta (carpeta o valor de `[tome]`) y su clave en el diccionario. */
export type TomeId = "characters" | "forge" | "herbarium" | "arcana" | "feats" | "bestiary";

/**
 * Lo fijo de cada tomo. El nombre, la descripción y el contenido están en el diccionario
 * (`dict.tomes[id]`); el link se arma con `href(locale, "/" + id)`.
 */
export interface Tome {
  id: TomeId;
  /** Leve giro de la tarjeta, para que no parezcan alineadas a máquina. */
  tilt: string;
  icon: ReactNode;
  /** El tomo principal del compendio: va primero y con más presencia. */
  featured?: boolean;
  /** Tiene su propia página en `app/[lang]/` en vez de la genérica `/[tome]`. */
  hasOwnPage?: boolean;
}

/**
 * Lo común de los íconos de los tomos (y de las secciones, `forge-icons.tsx`): un dibujo de línea de 1,5 sobre 48×48,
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
    tilt: "-0.5deg",
    featured: true,
    hasOwnPage: true,
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <circle cx="24" cy="12" r="6" />
        <path d="M12 42c0-9 5-16 12-16s12 7 12 16" />
        <path d="M6 42h36" />
      </svg>
    ),
  },
  {
    id: "forge",
    tilt: "-0.7deg",
    // Cinco pestañas, una por categoría (`docs/specs/forge.md`): `app/[lang]/forge/forge-page.tsx`.
    hasOwnPage: true,
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M6 18h24c0 6-4 9-9 10v6h7v6H12v-6h7v-6c-7-1-13-4-13-10Z" />
        <path d="M30 18h5c4 0 7-2 8-5" />
        <path d="M34 4l8 8M30 8l4-4M38 16l4-4" />
      </svg>
    ),
  },
  {
    id: "herbarium",
    tilt: "0.5deg",
    // Es una pestaña de Arcana: su página redirige ahí (`docs/specs/herbarium.md`).
    hasOwnPage: true,
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M30 6h8M32 6v9l7 13a5 5 0 0 1-4.5 7.5H23.5A5 5 0 0 1 19 28l7-13V6" />
        <path d="M21 25h18" />
        <path d="M14 44C8 36 4 28 8 18c6 4 10 12 6 26Z" />
        <path d="M14 44c-1-8-2-14-6-26" />
      </svg>
    ),
  },
  {
    id: "arcana",
    tilt: "-0.4deg",
    // Tarjetas de conjuros del usuario (`docs/specs/user-cards.md`).
    hasOwnPage: true,
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M22 6C23.5 18 28 22.5 40 24C28 25.5 23.5 30 22 42C20.5 30 16 25.5 4 24C16 22.5 20.5 18 22 6Z" />
        <circle cx="22" cy="24" r="2.5" />
        <path d="M40 5v8M36 9h8M41 37v6M38 40h6" />
      </svg>
    ),
  },
  {
    id: "feats",
    tilt: "0.6deg",
    // Tarjetas de dotes del usuario (`docs/specs/user-cards.md`).
    hasOwnPage: true,
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M24 4l5 10 11 1.5-8 7.5 2 11-10-5.5L14 34l2-11-8-7.5L19 14Z" />
        <path d="M16 38l-4 6M32 38l4 6M24 40v4" />
      </svg>
    ),
  },
  {
    id: "bestiary",
    tilt: "0.8deg",
    icon: (
      <svg aria-hidden="true" {...ICON_STROKE}>
        <path d="M3 26C11 14 37 14 45 26C37 38 11 38 3 26Z" />
        <circle cx="24" cy="26" r="6.5" />
        <path d="M24 21v10M24 5v5M10 9l3 4.5M38 9l-3 4.5" />
      </svg>
    ),
  },
];

/** Tomos que todavía no tienen contenido propio y usan la página genérica /[tome]. */
export const TOMES_WITH_GENERIC_PAGE = TOMES.filter((t) => !t.hasOwnPage);
