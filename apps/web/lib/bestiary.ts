/**
 * El Bestiario contra FastAPI (`/bestiario`): los tipos de las respuestas, los filtros de la URL y las lecturas. Solo
 * para el servidor (Server Components y el route handler de la ficha), como `api.ts`.
 *
 * Los parámetros llevan los mismos nombres en la URL de la página y en la API (`?tipo=dragon&vd_min=1/4`): la página
 * los lee, se queda con los válidos y se los pasa tal cual. Un valor inválido (una URL editada a mano) se ignora sin
 * error: la API respondería 422 y la página mostraría un aviso en lugar del listado.
 */
import { creatureSegment, type Locale } from "@repo/i18n";
import {
  ABILITIES,
  ABILITY_INFO,
  Monster,
  applyMonsterTexts,
  bestiaryFiltersJson,
  type Ability,
  type MonsterPayload,
  type MonsterStatBlock,
  type MonsterTexts,
} from "@repo/rules";
import { ApiUnreachable, apiFetch } from "./api";

/** Criaturas por página: el mismo `PAGE_SIZE` de `apps/api/catalog/bestiary.py`. */
export const PAGE_SIZE = 20;

/** Una fila del listado: `MonsterSummary` de `apps/api/catalog/models.py`. */
export interface MonsterSummary {
  id: number;
  name: string;
  /** Como en el bloque: «1/4», «10». */
  cr: string;
  /** Id de `CREATURE_TYPES`, o el texto de un tipo fuera de tabla. */
  type: string;
  /** Subtipo, ya traducido («Metálico»). */
  tag: string | null;
  size: string;
  alignment: string;
  ac: number;
  hp: number;
  source: string;
}

export interface MonsterPage {
  items: MonsterSummary[];
  /** Cuántas cumplen los filtros, en todas las páginas. */
  total: number;
}

/** Una criatura entera: el payload en inglés y los textos del idioma pedido (`{}` en inglés). */
export interface MonsterRead extends MonsterSummary {
  names: Partial<Record<Locale, string>>;
  payload: MonsterPayload;
  texts: MonsterTexts;
}

export interface SubtypeOption {
  /** En inglés: lo que va en `?subtipo=`. */
  value: string;
  label: string;
}

/** Los filtros que admiten varios valores (`?tipo=dragon&tipo=undead`): dentro de uno, cualquiera; entre filtros, todos. */
export const REPEATED_PARAMS = [
  "tipo",
  "subtipo",
  "tamano",
  "alineamiento",
  "movimiento",
  "sentido",
  "idioma",
  "resistencia",
  "inmunidad",
  "vulnerabilidad",
  "inmune_condicion",
  "salvacion",
  "habilidad",
  "fuente",
] as const;

/** Los de un solo valor. */
export const SINGLE_PARAMS = ["q", "vd_min", "vd_max", "ca_min", "ca_max", "pg_min", "pg_max", "legendario", "guarida", "orden"] as const;

export type FilterParam = (typeof REPEATED_PARAMS)[number] | (typeof SINGLE_PARAMS)[number];

/** Los valores válidos de cada filtro (los de un solo valor, en una lista de 0 o 1), y la página. */
export type BestiaryFilters = Record<FilterParam, string[]> & { page: number };

export const SOURCES = ["srd-5.2", "compendios"] as const;
export const ORDERS = ["vd", "-vd", "nombre", "-nombre", "ca", "-ca", "pg", "-pg"] as const;
export type Order = (typeof ORDERS)[number];

const FILTERS = bestiaryFiltersJson();

/** Los ids que acepta cada filtro con ids: las mismas tablas de `@repo/rules` con las que valida la API. */
const ALLOWED: Partial<Record<FilterParam, readonly string[]>> = {
  vd_min: FILTERS.challenge_ratings,
  vd_max: FILTERS.challenge_ratings,
  tipo: FILTERS.types,
  tamano: FILTERS.sizes,
  alineamiento: FILTERS.alignments,
  movimiento: FILTERS.movements,
  sentido: FILTERS.senses,
  idioma: FILTERS.languages,
  resistencia: FILTERS.damage_types,
  inmunidad: FILTERS.damage_types,
  vulnerabilidad: FILTERS.damage_types,
  inmune_condicion: FILTERS.conditions,
  salvacion: FILTERS.abilities,
  habilidad: FILTERS.skills,
  fuente: SOURCES,
  orden: ORDERS,
  legendario: ["true"],
  guarida: ["true"],
};

/** CA y PG: enteros sin signo. Cinco cifras alcanzan (la Tarasca tiene 697 PG) y no desbordan la columna. */
const BOUND = /^\d{1,5}$/;
const BOUNDS: readonly FilterParam[] = ["ca_min", "ca_max", "pg_min", "pg_max"];
/** Un subtipo viene de los datos, no de una tabla: la API no lo valida y uno desconocido da 0. */
const SUBTYPE_MAX = 40;
const SEARCH_MAX = 80;
/** Trae caracteres de control: nadie los escribe, y un NUL hace que la API responda 422 (Postgres no lo acepta en un texto). */
const hasControl = (text: string) =>
  [...text].some((c) => {
    const code = c.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });

const valuesOf = (raw: string | string[] | undefined): string[] => (raw === undefined ? [] : Array.isArray(raw) ? raw : [raw]);

function validValues(param: FilterParam, raw: string | string[] | undefined): string[] {
  const values = valuesOf(raw);
  if (param === "q") {
    const q = values[0]?.trim().slice(0, SEARCH_MAX);
    return q && !hasControl(q) ? [q] : [];
  }
  let valid: string[];
  if (BOUNDS.includes(param)) valid = values.filter((v) => BOUND.test(v));
  else if (param === "subtipo") valid = values.filter((v) => v.length > 0 && v.length <= SUBTYPE_MAX && !hasControl(v));
  else valid = values.filter((v) => ALLOWED[param]?.includes(v));
  const unique = [...new Set(valid)];
  return (SINGLE_PARAMS as readonly string[]).includes(param) ? unique.slice(0, 1) : unique;
}

/** Los filtros válidos de los `searchParams` de la página. Lo demás se ignora. */
export function parseBestiaryFilters(search: Record<string, string | string[] | undefined>): BestiaryFilters {
  const filters = Object.fromEntries(
    [...REPEATED_PARAMS, ...SINGLE_PARAMS].map((param) => [param, validValues(param, search[param])]),
  ) as Record<FilterParam, string[]>;
  const rawPage = valuesOf(search.pagina)[0];
  const page = rawPage && /^\d{1,4}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  return { ...filters, page };
}

/** El orden pedido, o el de por defecto (VD). */
export const orderOf = (filters: BestiaryFilters): Order => (filters.orden[0] as Order | undefined) ?? "vd";

/** Hay algún filtro puesto (el orden y la página no cuentan): se ofrece limpiarlos. */
export const hasFilters = (filters: BestiaryFilters): boolean =>
  [...REPEATED_PARAMS, ...SINGLE_PARAMS].some((param) => param !== "orden" && filters[param].length > 0);

/**
 * Los filtros como query, con los mismos nombres en la página y en la API. `page` reemplaza la página; la primera no
 * se escribe, así el link a la página 1 es la URL sin `pagina`.
 */
export function bestiarySearch(filters: BestiaryFilters, overrides: { page?: number } = {}): URLSearchParams {
  const search = new URLSearchParams();
  for (const param of [...SINGLE_PARAMS, ...REPEATED_PARAMS]) for (const value of filters[param]) search.append(param, value);
  const page = overrides.page ?? filters.page;
  if (page > 1) search.set("pagina", String(page));
  return search;
}

/** Ruta canónica de la página de una criatura (`/bestiary/204-tarasca`); se pasa por `href(locale, …)`. */
export const creaturePath = (id: number, name: string): string => `/bestiary/${creatureSegment(id, name)}`;

/** Una página del listado. `null` si la API no responde. Sin sesión: hoy todas las criaturas son públicas. */
export async function listMonsters(filters: BestiaryFilters, locale: Locale): Promise<MonsterPage | null> {
  const search = bestiarySearch(filters);
  search.set("locale", locale);
  let res: Response;
  try {
    res = await apiFetch(`/bestiario?${search}`, {}, { anonymous: true });
  } catch (error) {
    if (error instanceof ApiUnreachable) return null;
    throw error;
  }
  return res.ok ? ((await res.json()) as MonsterPage) : null;
}

/** Los subtipos del filtro, con su etiqueta en `locale`. `[]` si la API no responde: el filtro queda sin opciones. */
export async function listSubtypes(locale: Locale): Promise<SubtypeOption[]> {
  try {
    const res = await apiFetch(`/bestiario/subtipos?locale=${locale}`, {}, { anonymous: true });
    return res.ok ? ((await res.json()) as SubtypeOption[]) : [];
  } catch (error) {
    if (error instanceof ApiUnreachable) return [];
    throw error;
  }
}

/** Una criatura. `undefined` si no existe; `ApiUnreachable` si la API no responde o falla. */
export async function readMonster(id: number, locale: Locale): Promise<MonsterRead | undefined> {
  const res = await apiFetch(`/bestiario/${id}?locale=${locale}`, {}, { anonymous: true });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new ApiUnreachable(`La API respondió ${res.status} en /bestiario/${id}`);
  return (await res.json()) as MonsterRead;
}

/**
 * La ficha de una criatura en `locale`: la traducción encima del payload en inglés, y los números derivados (PG, CD,
 * modificadores) calculados por `@repo/rules`. Se arma en el servidor: al navegador llega solo el texto.
 */
export function monsterStatBlock(monster: MonsterRead, locale: Locale): MonsterStatBlock {
  return Monster.fromPayload(applyMonsterTexts(monster.payload, { ...monster.texts, name: monster.name })).toStatBlock(locale);
}

/** La sigla y el nombre de cada ability en `locale`, para la tabla de la ficha (`<abbr title="Fuerza">FUE</abbr>`). */
export type AbilityNames = Record<Ability, { abbr: string; name: string }>;

export const abilityNames = (locale: Locale): AbilityNames =>
  Object.fromEntries(ABILITIES.map((a) => [a, { abbr: ABILITY_INFO[a].abbr[locale], name: ABILITY_INFO[a].name[locale] }])) as AbilityNames;
