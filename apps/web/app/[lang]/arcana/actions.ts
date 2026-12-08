"use server";

import type { CatalogFilter, CatalogHit, CatalogInfo } from "@repo/character-sheet";
import { isLocale, translate, type Locale, type Localized } from "@repo/i18n";
import { ApiUnreachable, apiFetch } from "../../../lib/api";
import {
  CARD_API,
  cardInfo,
  isCardKind,
  toHit,
  type AnyCard,
  type CardInputOf,
  type CardKind,
  type CardOf,
  type CardOrigin,
  type CardSummaryOf,
  type FeatCategory,
  type FeatSummary,
  type HerbCategory,
  type HerbSummary,
  type SpellCard,
  type SpellSummary,
} from "../../../lib/cards";
import type { ForgeCategory, ForgeRarity, ForgeSection, ForgeSummary } from "../../../lib/forge";
import { API_DOWN, apiErrorMessage } from "../characters/api-errors";

/**
 * Tarjetas de conjuros, dotes, del herbolario y de la Forja contra FastAPI (`docs/specs/user-cards.md`). Las usan el
 * buscador de la hoja, Arcana, Dotes y la Forja.
 * Borrar es `deleteItem` de `library/actions.ts` (las tarjetas también son de la biblioteca).
 */

/** Cuántos resultados pide el buscador de la hoja. */
const SEARCH_LIMIT = 20;

const SIGN_IN_FOR_CARDS: Localized = {
  es: "Iniciá sesión para guardar tus tarjetas.",
  en: "Sign in to save your cards.",
  pt: "Entre na sua conta para salvar suas cartas.",
};
const CARD_INVALID: Localized = {
  es: "Revisá la tarjeta: hay un campo vacío o demasiado largo.",
  en: "Check the card: a field is empty or too long.",
  pt: "Revise a carta: há um campo vazio ou longo demais.",
};
const CARD_LIMIT: Localized = {
  es: "Ya tenés 500 tarjetas de este tipo. Borrá alguna para hacer lugar.",
  en: "You already have 500 cards of this kind. Delete one to make room.",
  pt: "Você já tem 500 cartas deste tipo. Apague alguma para abrir espaço.",
};
const CARD_GONE: Localized = {
  es: "Esa tarjeta ya no existe.",
  en: "That card no longer exists.",
  pt: "Essa carta não existe mais.",
};
const SAVE_FAILED: Localized = {
  es: "No se pudo guardar la tarjeta. Probá de nuevo.",
  en: "The card couldn't be saved. Try again.",
  pt: "Não foi possível salvar a carta. Tente de novo.",
};

export type CardSaveResult =
  | { ok: true; id: number; info: CatalogInfo; card: AnyCard }
  | { ok: false; error: string };

const asLocale = (locale: string): Locale => (isLocale(locale) ? locale : "es");
const isKind = isCardKind;
const isId = (id: unknown): id is number => Number.isSafeInteger(id) && (id as number) > 0;

/** GET que puede fallar sin más: `null` si la API no responde o no hay nada. */
async function readJson<T>(path: string): Promise<T | null> {
  let res: Response;
  try {
    res = await apiFetch(path);
  } catch (error) {
    if (error instanceof ApiUnreachable) return null;
    throw error;
  }
  if (!res.ok) {
    if (process.env.NODE_ENV !== "production" && res.status !== 404) console.warn("[cards] read failed:", path, res.status);
    return null;
  }
  return (await res.json()) as T;
}

/** Un id de categoría o de sección de la Forja: palabras en minúscula con `_` (`martial_melee`). */
const FILTER_WORD = /^[a-z_]{1,20}$/;

/**
 * Busca por nombre en la SRD y en las tarjetas del usuario (sin sesión, solo la SRD). Si la API no responde devuelve
 * `[]`: el buscador igual ofrece crear.
 *
 * `filter` solo cuenta en la Forja (las armas de la tabla, las armaduras de la CA): la categoría va como `categoria`, y
 * una sola sección como `seccion`. La API filtra por una sección; con varias se pide la categoría y se descartan acá
 * las otras secciones (por eso se piden más resultados).
 */
export async function searchCatalog<K extends CardKind>(
  kind: K,
  query: string,
  locale: Locale,
  filter?: CatalogFilter,
): Promise<CatalogHit[]> {
  const q = typeof query === "string" ? query.trim().slice(0, 80) : "";
  if (!isKind(kind) || !q) return [];
  const params = new URLSearchParams({ q, locale: asLocale(locale) });
  // Lo que manda el cliente llega sin garantías: solo palabras de id, y una lista de verdad.
  const category = kind === "forge" && typeof filter?.category === "string" && FILTER_WORD.test(filter.category) ? filter.category : undefined;
  const sections: string[] =
    kind === "forge" && Array.isArray(filter?.sections)
      ? filter.sections.filter((s): s is string => typeof s === "string" && FILTER_WORD.test(s))
      : [];
  if (category) params.set("categoria", category);
  const [only, ...more] = sections;
  if (only !== undefined && more.length === 0) params.set("seccion", only);
  const filterHere = more.length > 0;
  params.set("limite", String(filterHere ? SEARCH_LIMIT * 3 : SEARCH_LIMIT));
  const hits = await readJson<CardSummaryOf<K>[]>(`${CARD_API[kind]}?${params}`);
  const all = (hits ?? []).map((hit) => toHit(kind, hit));
  if (!filterHere) return all;
  // Como `matchesFilter` de la hoja: lo que el resultado no dice no se descarta.
  return all.filter((hit) => hit.section === undefined || sections.includes(hit.section)).slice(0, SEARCH_LIMIT);
}

/** La tarjeta completa, para editarla. `null` si no existe o es de otro usuario. */
export async function readCard<K extends CardKind>(kind: K, id: number, locale: Locale): Promise<CardOf<K> | null> {
  if (!isKind(kind) || !isId(id)) return null;
  return readJson<CardOf<K>>(`${CARD_API[kind]}/${id}?locale=${asLocale(locale)}`);
}

/** Los tokens de compartir: los mismos topes que `GET /compartidos/{token}` de la API. */
const SHARE_TOKEN = /^[\w-]{8,32}$/;

/**
 * Un conjuro entero de un personaje compartido, para quien abre el link (sin sesión). La API solo da los que el
 * personaje usa, de la SRD o de su dueño. `null` si no está o la API no responde.
 */
export async function readSharedSpell(token: string, id: number, locale: Locale): Promise<SpellCard | null> {
  if (typeof token !== "string" || !SHARE_TOKEN.test(token) || !isId(id)) return null;
  return readJson<SpellCard>(`/compartidos/${token}/conjuros/${id}?locale=${asLocale(locale)}`);
}

/** Lo que va a la hoja para un resultado elegido. */
export async function readCatalogEntry<K extends CardKind>(kind: K, id: number, locale: Locale): Promise<CatalogInfo | null> {
  const card = await readCard(kind, id, locale);
  return card ? cardInfo(kind, card) : null;
}

/**
 * Crea (sin `id`) o reemplaza una tarjeta. Se guarda en el idioma de la página. Devuelve también lo que va a la hoja,
 * para que el buscador llene la fila sin otra vuelta.
 */
export async function saveCard<K extends CardKind>(
  kind: K,
  input: CardInputOf<K>,
  locale: Locale,
  id?: number,
): Promise<CardSaveResult> {
  const lang = asLocale(locale);
  if (!isKind(kind) || (id !== undefined && !isId(id))) return { ok: false, error: translate(SAVE_FAILED, lang) };

  let res: Response;
  try {
    res = await apiFetch(id ? `${CARD_API[kind]}/${id}` : CARD_API[kind], {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({ ...input, locale: lang }),
    });
  } catch (error) {
    if (error instanceof ApiUnreachable) return { ok: false, error: translate(API_DOWN, lang) };
    throw error;
  }
  if (!res.ok) {
    if (process.env.NODE_ENV !== "production") console.warn("[cards] save failed:", res.status);
    const known: Partial<Record<number, Localized>> = { 401: SIGN_IN_FOR_CARDS, 404: CARD_GONE, 409: CARD_LIMIT, 422: CARD_INVALID };
    const message = known[res.status];
    return { ok: false, error: message ? translate(message, lang) : await apiErrorMessage(res, SAVE_FAILED, lang) };
  }
  const card = (await res.json()) as CardOf<K>;
  return { ok: true, id: card.id, info: cardInfo(kind, card), card };
}

export interface SpellListFilters {
  q?: string;
  /** Id de clase en inglés (`wizard`). */
  classId?: string;
  /** Nivel exacto, 0–9. La API solo filtra por máximo: el mínimo se aplica acá. */
  level?: number;
  /** `todos` (SRD, propias y publicadas) si falta. */
  origin?: CardOrigin;
}

/**
 * Una lista de tarjetas filtrada por origen (`todos` si falta) y por nombre, más los filtros propios del tipo
 * (`extra`). Sin `limite`: la API devuelve todo (la SRD son 338 conjuros y 17 dotes, más hasta 500 tarjetas propias).
 * `null` si la API no responde.
 */
async function listCards<K extends CardKind>(
  kind: K,
  common: { q?: string; origin?: CardOrigin },
  extra: Record<string, string | undefined>,
  locale: Locale,
): Promise<CardSummaryOf<K>[] | null> {
  const params = new URLSearchParams({ locale: asLocale(locale), origen: common.origin ?? "todos" });
  const q = common.q?.trim().slice(0, 80);
  if (q) params.set("q", q);
  for (const [key, value] of Object.entries(extra)) if (value !== undefined) params.set(key, value);
  let res: Response;
  try {
    res = await apiFetch(`${CARD_API[kind]}?${params}`);
  } catch (error) {
    if (error instanceof ApiUnreachable) return null;
    throw error;
  }
  return res.ok ? ((await res.json()) as CardSummaryOf<K>[]) : null;
}

/**
 * Los conjuros de Arcana, filtrados por origen: la SRD, los publicados por la comunidad, mis favoritos o los míos, en el
 * orden de la API (nivel, id). `null` si la API no responde.
 */
export async function listSpells(filters: SpellListFilters, locale: Locale): Promise<SpellSummary[] | null> {
  const { level } = filters;
  const spells = await listCards(
    "spell",
    filters,
    { clase: filters.classId, nivel_max: level === undefined ? undefined : String(level) },
    locale,
  );
  return spells && level !== undefined ? spells.filter((s) => s.level === level) : spells;
}

export interface FeatListFilters {
  q?: string;
  /** `origin`, `general`, `fighting_style` o `epic_boon`. */
  category?: FeatCategory;
  /** `todos` (SRD, propias y publicadas) si falta. */
  origin?: CardOrigin;
}

/** Las dotes del tomo de Dotes, con los mismos orígenes que `listSpells`, en el orden de la API (id). */
export async function listFeats(filters: FeatListFilters, locale: Locale): Promise<FeatSummary[] | null> {
  return listCards("feat", filters, { categoria: filters.category }, locale);
}

export interface HerbListFilters {
  q?: string;
  /** `poison`, `potion`, `ointment`, `herb`, `root` o `plasm`. */
  category?: HerbCategory;
  /** `todos` (SRD, propias y publicadas) si falta. */
  origin?: CardOrigin;
}

/** Las entradas del Herbolario, con los mismos orígenes que `listSpells`, en el orden de la API (id). */
export async function listHerbs(filters: HerbListFilters, locale: Locale): Promise<HerbSummary[] | null> {
  return listCards("herb", filters, { categoria: filters.category }, locale);
}

export interface ForgeListFilters {
  q?: string;
  /** La pestaña: `weapon`, `armor`, `magic`, `trinket` o `gear`. */
  category: ForgeCategory;
  /** Una sección de la categoría (`martial_melee`, `heavy`, `ring`…). */
  section?: ForgeSection;
  /** Rareza exacta, con `varies` como una más. Solo en los mágicos. */
  rarity?: ForgeRarity;
  /** `si`: solo las que requieren sintonización; `no`: las que no. Solo en los mágicos. */
  attunement?: "si" | "no";
  /** `todos` (SRD, propias y publicadas) si falta. */
  origin?: CardOrigin;
}

/**
 * Los objetos de una pestaña de la Forja, con los mismos orígenes que `listSpells`, en el orden de la API (categoría,
 * sección, id). `null` si la API no responde.
 */
export async function listForge(filters: ForgeListFilters, locale: Locale): Promise<ForgeSummary[] | null> {
  return listCards(
    "forge",
    filters,
    { categoria: filters.category, seccion: filters.section, rareza: filters.rarity, sintonizacion: filters.attunement },
    locale,
  );
}

/**
 * Pone o saca la estrella de una tarjeta (`PUT`/`DELETE …/favorito`). `false` si no se pudo: sin sesión, la tarjeta ya
 * no se puede ver o la API no responde.
 */
export async function setFavorite(kind: CardKind, id: number, on: boolean): Promise<boolean> {
  if (!isKind(kind) || !isId(id) || typeof on !== "boolean") return false;
  try {
    const res = await apiFetch(`${CARD_API[kind]}/${id}/favorito`, { method: on ? "PUT" : "DELETE" });
    return res.ok;
  } catch (error) {
    if (error instanceof ApiUnreachable) return false;
    throw error;
  }
}
