/**
 * La biblioteca contra FastAPI (`/biblioteca`, `/compartidos/{token}`, `/personajes/{id}`): tipos de las respuestas y
 * lecturas para Server Components (como `api.ts`, solo se usa en el servidor). Las escrituras están en `app/[lang]/library/actions.ts`.
 */
import type { Locale } from "@repo/i18n";
import type { Catalog } from "@repo/rules";
import { cache } from "react";
import { apiFetch, type ApiFetchOptions } from "./api";
import type { CardKind } from "./cards";
import type { Portrait } from "./portraits";

/**
 * Tipos de creación: el personaje y cada tipo de tarjeta (las tarjetas también son de la biblioteca). Coincide con
 * `Kind` de `apps/api/library/models.py`.
 */
export type LibraryKind = "character" | CardKind;

export interface CharacterDetails {
  species: string;
  class_ids: string[];
  level: number;
}

/** Tarjetas de conjuro y de dote (`docs/specs/user-cards.md`): ids enteros, desde 1.000.000. */
export interface SpellDetails {
  level: number;
  school: string;
}

export interface FeatDetails {
  category: string;
}

/** Entradas del herbolario (`docs/specs/herbarium.md`). */
export interface HerbDetails {
  category: string;
}

/** Objetos de la Forja (`docs/specs/forge.md`): la categoría es la pestaña y la sección, el grupo dentro de ella. */
export interface ForgeDetails {
  category: string;
  section: string;
}

interface LibraryItemBase {
  title: string;
  locale: Locale;
  shared: boolean;
  created_at: string;
  updated_at: string;
}

/** Los `details` de cada tipo de tarjeta. Si un tipo de `CARD_KINDS` no tiene entrada acá, `LibraryItem` no compila. */
interface CardDetailsMap {
  spell: SpellDetails;
  feat: FeatDetails;
  herb: HerbDetails;
  forge: ForgeDetails;
}

/** Una tarjeta de la biblioteca: id entero y los `details` de su tipo. */
type CardItem = { [K in CardKind]: { kind: K; id: number; details: CardDetailsMap[K] } }[CardKind];

/**
 * Un personaje de la biblioteca. `portrait` es el estado de su retrato, o null si no tiene. `published`: aparece en
 * los «personajes parecidos» de otros usuarios.
 */
type CharacterItem = { kind: "character"; id: string; details: CharacterDetails; portrait: Portrait | null; published: boolean };

export type LibraryItem = LibraryItemBase & (CharacterItem | CardItem);

/**
 * Los conjuros y dotes de la base que referencia el payload, ya en el idioma pedido: lo que espera
 * `toSheetValues({ catalog })` para mostrar nombres en vez de ids. Viene de `catalog/lookup.py`; en JSON las claves
 * son texto (`"21"`), que indexa igual que el número.
 */
export type ApiCatalog = Required<Catalog>;

export interface SharedItem {
  kind: LibraryKind;
  title: string;
  locale: Locale;
  payload: unknown;
  catalog: ApiCatalog;
  /** El retrato, solo si está listo. La imagen se pide a `sharedPortraitUrl(token)`. */
  portrait: Portrait | null;
  updated_at: string;
}

export interface SavedCharacter {
  id: string;
  name: string;
  locale: Locale;
  payload: unknown;
  catalog: ApiCatalog;
  share_token: string | null;
  /** Estado de su retrato, o null si nunca se pidió. */
  portrait: Portrait | null;
}

/** Ruta de la API de cada tipo (para abrir, compartir y borrar) y su página en la web (ruta canónica). */
export const KIND_ROUTES: Record<LibraryKind, { api: string; page: string }> = {
  character: { api: "/personajes", page: "/characters" },
  // Los conjuros se abren en Arcana y las dotes en su tomo, con `?editar=spell-<id>` (`cardParam` de `lib/cards.ts`).
  spell: { api: "/conjuros", page: "/arcana" },
  feat: { api: "/dotes", page: "/feats" },
  // El herbolario es una pestaña de Arcana.
  herb: { api: "/herbolario", page: "/arcana/herbarium" },
  // La Forja reparte sus objetos en cinco pestañas: esta es la de armas, y cada una manda un `?ver=` de otra categoría
  // a la suya. Quien sabe la categoría (la biblioteca) linkea directo con `forgeTabPath`.
  forge: { api: "/forja", page: "/forge" },
};

/** Resultado de una lectura: los datos, o por qué no hay (sin sesión, no existe, la API no responde). */
export type Read<T> = { ok: true; data: T } | { ok: false; reason: "signed-out" | "not-found" | "unavailable" };

export async function read<T>(path: string, options?: ApiFetchOptions): Promise<Read<T>> {
  let res: Response;
  try {
    res = await apiFetch(path, {}, options);
  } catch {
    // `ApiUnreachable`: la API o Neon Auth no respondieron (o falta `API_URL`).
    return { ok: false, reason: "unavailable" };
  }
  if (res.status === 401) return { ok: false, reason: "signed-out" };
  // 422: un id o token mal formado es lo mismo que uno que no existe.
  if (res.status === 404 || res.status === 422) return { ok: false, reason: "not-found" };
  if (!res.ok) return { ok: false, reason: "unavailable" };
  return { ok: true, data: (await res.json()) as T };
}

/** Lo último que guardó el usuario; con `kind`, solo de ese tipo. */
export const listLibrary = (limit: number, kind?: LibraryKind) =>
  read<LibraryItem[]>(`/biblioteca?limit=${limit}${kind ? `&kind=${kind}` : ""}`);

/**
 * `cache`: la metadata y la página piden lo mismo en un solo render (por eso piden con los mismos argumentos).
 * `locale` es el idioma de la página: el `catalog` viene con los nombres en ese idioma. La ruta es pública: va sin
 * sesión.
 */
export const getSharedItem = cache((token: string, locale: Locale) =>
  read<SharedItem>(`/compartidos/${encodeURIComponent(token)}?locale=${locale}`, { anonymous: true }),
);

export const getSavedCharacter = cache((id: string, locale: Locale) =>
  read<SavedCharacter>(`/personajes/${encodeURIComponent(id)}?locale=${locale}`),
);

/**
 * Un personaje parecido (`GET /personajes/{id}/parecidos`, `apps/api/characters/similar.py`). Si es mío trae `id`;
 * si es de otro usuario (publicado), solo `share_token`. `portrait` solo viene si el retrato está listo.
 */
export type SimilarCharacter = CharacterDetails & {
  name: string;
  locale: Locale;
  similarity: number;
  portrait: Portrait | null;
} & ({ mine: true; id: string; share_token: null } | { mine: false; id: null; share_token: string });

/** Los personajes más parecidos a uno mío: míos o publicados por otros. Vacío si todavía no tiene vector. */
export const getSimilarCharacters = (id: string, limit = 6) =>
  read<SimilarCharacter[]>(`/personajes/${encodeURIComponent(id)}/parecidos?limite=${limit}`);
