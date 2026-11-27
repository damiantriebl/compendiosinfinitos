import type { ReactNode } from "react";

export interface Tomo {
  slug: string;
  nombre: string;
  descripcion: string;
  /** Qué se va a poder crear en el tomo; se muestra en su página. */
  contenido: string;
  href: string;
  /** Leve giro de la tarjeta, para que no parezcan alineadas a máquina. */
  giro: string;
  icono: ReactNode;
  /** El tomo principal del compendio: va primero y con más presencia. */
  destacado?: boolean;
  /** Tiene su propia página en `app/` en vez de la genérica `/[tomo]`. */
  paginaPropia?: boolean;
}

const trazo = {
  viewBox: "0 0 48 48",
  width: "100%",
  height: "100%",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export const TOMOS: Tomo[] = [
  {
    slug: "civiles",
    nombre: "Civiles",
    descripcion: "Gente común para tu mesa, con hoja completa.",
    contenido: "Herreras, posaderos, guardias y vecinos, generados con su hoja de personaje.",
    href: "/civiles",
    giro: "-0.5deg",
    destacado: true,
    paginaPropia: true,
    icono: (
      <svg aria-hidden="true" {...trazo}>
        <circle cx="24" cy="12" r="6" />
        <path d="M12 42c0-9 5-16 12-16s12 7 12 16" />
        <path d="M6 42h36" />
      </svg>
    ),
  },
  {
    slug: "forja",
    nombre: "Forja",
    descripcion: "Armas, armaduras y herrajes.",
    contenido: "Espadas, escudos, cotas y todo lo que sale del yunque.",
    href: "/forja",
    giro: "-0.7deg",
    icono: (
      <svg aria-hidden="true" {...trazo}>
        <path d="M6 18h24c0 6-4 9-9 10v6h7v6H12v-6h7v-6c-7-1-13-4-13-10Z" />
        <path d="M30 18h5c4 0 7-2 8-5" />
        <path d="M34 4l8 8M30 8l4-4M38 16l4-4" />
      </svg>
    ),
  },
  {
    slug: "herbolario",
    nombre: "Herbolario",
    descripcion: "Plantas, venenos y plasmas.",
    contenido: "Hierbas, raíces, venenos, ungüentos y plasmas.",
    href: "/herbolario",
    giro: "0.5deg",
    icono: (
      <svg aria-hidden="true" {...trazo}>
        <path d="M30 6h8M32 6v9l7 13a5 5 0 0 1-4.5 7.5H23.5A5 5 0 0 1 19 28l7-13V6" />
        <path d="M21 25h18" />
        <path d="M14 44C8 36 4 28 8 18c6 4 10 12 6 26Z" />
        <path d="M14 44c-1-8-2-14-6-26" />
      </svg>
    ),
  },
  {
    slug: "arcana",
    nombre: "Arcana",
    descripcion: "Conjuros, rituales y reliquias.",
    contenido: "Conjuros, fórmulas, rituales y objetos encantados.",
    href: "/arcana",
    giro: "-0.4deg",
    icono: (
      <svg aria-hidden="true" {...trazo}>
        <path d="M22 6C23.5 18 28 22.5 40 24C28 25.5 23.5 30 22 42C20.5 30 16 25.5 4 24C16 22.5 20.5 18 22 6Z" />
        <circle cx="22" cy="24" r="2.5" />
        <path d="M40 5v8M36 9h8M41 37v6M38 40h6" />
      </svg>
    ),
  },
  {
    slug: "bestiario",
    nombre: "Bestiario",
    descripcion: "Criaturas, espíritus y bestias.",
    contenido: "Criaturas, espíritus y bestias, con su ficha y su lámina.",
    href: "/bestiario",
    giro: "0.8deg",
    icono: (
      <svg aria-hidden="true" {...trazo}>
        <path d="M3 26C11 14 37 14 45 26C37 38 11 38 3 26Z" />
        <circle cx="24" cy="26" r="6.5" />
        <path d="M24 21v10M24 5v5M10 9l3 4.5M38 9l-3 4.5" />
      </svg>
    ),
  },
];

/** Tomos que todavía no tienen contenido propio y usan la página genérica /[tomo]. */
export const TOMOS_CON_PAGINA = TOMOS.filter((t) => !t.paginaPropia && t.href === `/${t.slug}`);
