import type { ReactNode } from "react";
import type { ForgeCategory } from "../../../lib/forge";
import { ICON_STROKE } from "./tomes";

/**
 * Los íconos de las pestañas de la Forja (`docs/specs/forge.md`, «Pestañas en una fila»): uno por categoría, con el
 * estilo y la forma de los íconos de los tomos (`TOMES[n].icon`). Son decorativos (`aria-hidden`): el nombre de la
 * pestaña va al lado.
 */
export const FORGE_ICONS: Record<ForgeCategory, ReactNode> = {
  // Armas: dos espadas cruzadas, con guarda y pomo.
  weapon: (
    <svg aria-hidden="true" {...ICON_STROKE}>
      <path d="M42 6l-2 6-21 21-4-4 21-21Z" />
      <path d="M12 26l10 10M17 31l-6 6" />
      <circle cx="9.5" cy="38.5" r="2" />
      <path d="M6 6l2 6 21 21 4-4-21-21Z" />
      <path d="M36 26l-10 10M31 31l6 6" />
      <circle cx="38.5" cy="38.5" r="2" />
    </svg>
  ),
  // Armaduras: un escudo con una cruz.
  armor: (
    <svg aria-hidden="true" {...ICON_STROKE}>
      <path d="M8 8Q24 2 40 8V22C40 32 33 39 24 44C15 39 8 32 8 22Z" />
      <path d="M24 5v39M8 19h32" />
    </svg>
  ),
  // Objetos mágicos: un anillo con una gema, y dos destellos como los de Arcana.
  magic: (
    <svg aria-hidden="true" {...ICON_STROKE}>
      <circle cx="24" cy="32" r="11" />
      <circle cx="24" cy="32" r="7.5" />
      <path d="M19 11h10l3 4-8 6-8-6Z" />
      <path d="M16 15h16" />
      <path d="M39 4v7M35.5 7.5h7M9 22v5M6.5 24.5h5" />
    </svg>
  ),
  // Baratijas: un relicario colgado de su cadena, con un rombo grabado.
  trinket: (
    <svg aria-hidden="true" {...ICON_STROKE}>
      <path d="M12 4c1 9 6 14 12 16 6-2 11-7 12-16" />
      <circle cx="24" cy="22" r="2" />
      <ellipse cx="24" cy="34" rx="8" ry="10" />
      <path d="M24 29l4 5-4 5-4-5Z" />
    </svg>
  ),
  // Objetos no mágicos: una mochila de aventurero, con su asa, la solapa y el bolsillo.
  gear: (
    <svg aria-hidden="true" {...ICON_STROKE}>
      <path d="M14 16c0-5 4-8 10-8s10 3 10 8v24a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3Z" />
      <path d="M20 8.5a4 4 0 0 1 8 0" />
      <path d="M14 22c5 3 15 3 20 0M24 24.3V30" />
      <path d="M18 30h12v6a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2Z" />
    </svg>
  ),
};
