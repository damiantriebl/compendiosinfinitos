import { HTML_LANG, type Locale } from "@repo/i18n";
import { DAMAGE_TYPES, WEAPON_PROPERTIES } from "@repo/rules";
import {
  distanceIn,
  isArmorStats,
  isWeaponStats,
  splitCost,
  USES_METRIC,
  weightIn,
  type ForgeStats,
  type ForgeSummary,
  type ForgeWeaponStats,
} from "../../../lib/forge";
import type { Dictionary } from "../dictionaries";

/**
 * Cómo se escribe un objeto de la Forja en cada idioma (`docs/specs/forge.md`, decisión 10): precios, pesos, alcances,
 * daño, propiedades, CA y rareza. Lo usan la vista de la tarjeta (`card-view.tsx`, en el cliente) y la lista de cada
 * pestaña (`forge-page.tsx`, en el servidor): no tiene nada de uno ni del otro.
 *
 * Los textos salen de `dict.cards.forge`; los nombres de los tipos de daño y de las propiedades, de `@repo/rules`
 * (los del glosario).
 */

export type ForgeDict = Dictionary["cards"]["forge"];

/** Lo que pide cada texto: un trozo del diccionario indexado con un id que viene de la API (puede no estar). */
const lookup = <T extends Record<string, string>>(table: T, key: string): string | undefined =>
  Object.hasOwn(table, key) ? table[key as keyof T] : undefined;

/** Un número como se escribe en el idioma: «1,5» y «1.500» en español, «1.5» y «1,500» en inglés. */
export const formatNumber = (n: number, locale: Locale) =>
  new Intl.NumberFormat(HTML_LANG[locale], { maximumFractionDigits: 3 }).format(n);

/** «50 po», «5 pp», «1.500 po»: la moneda más alta que da entero, con la abreviatura del glosario. */
export function costText(cp: number, locale: Locale, t: ForgeDict): string {
  const { amount, coin } = splitCost(cp);
  return t.costValue.replace("{n}", formatNumber(amount, locale)).replace("{coin}", t.coins[coin]);
}

/** «3 kg» en español y portugués (la mitad de las libras), «6 lb» en inglés. */
export const weightText = (lb: number, locale: Locale, t: ForgeDict) =>
  t.weightValue.replace("{n}", formatNumber(weightIn(lb, USES_METRIC[locale]), locale));

/** «alcance 24/96 m», «Range 80/320 ft». */
export function rangeText([normal, long]: readonly [number, number], locale: Locale, t: ForgeDict): string {
  const metric = USES_METRIC[locale];
  return t.rangeValue
    .replace("{normal}", formatNumber(distanceIn(normal, metric), locale))
    .replace("{long}", formatNumber(distanceIn(long, metric), locale));
}

/** El nombre de un tipo de daño, como lo escribe el glosario: «cortante», «Slashing». */
const damageTypeName = (type: string, locale: Locale) =>
  Object.hasOwn(DAMAGE_TYPES, type) ? DAMAGE_TYPES[type as keyof typeof DAMAGE_TYPES].name[locale] : type;

/** «2d6 cortante», «2d6 Slashing». */
export const damageText = (stats: ForgeWeaponStats, locale: Locale, t: ForgeDict) =>
  t.damageValue.replace("{dice}", stats.damage).replace("{type}", damageTypeName(stats.damage_type, locale));

type WeaponPropertyData = NonNullable<ForgeWeaponStats["properties"]>[number];

/**
 * Una propiedad con sus datos, como en la SRD: «arrojadiza (alcance 6/18 m)», «munición (alcance 24/96 m; virote)»,
 * «versátil (1d10)», «a dos manos (salvo a caballo)».
 */
export function propertyText(property: WeaponPropertyData, locale: Locale, t: ForgeDict): string {
  const name = Object.hasOwn(WEAPON_PROPERTIES, property.id)
    ? WEAPON_PROPERTIES[property.id as keyof typeof WEAPON_PROPERTIES].name[locale]
    : property.id;
  const data = [
    property.range && rangeText(property.range, locale, t),
    property.ammo && (lookup(t.ammoTypes, property.ammo) ?? property.ammo),
    property.dice,
    property.unless_mounted && t.unlessMounted,
  ].filter(Boolean);
  return data.length ? t.propertyData.replace("{name}", name).replace("{data}", data.join("; ")) : name;
}

/** Las propiedades de un arma, separadas por coma; «Ninguna» si no tiene. */
export function propertiesText(stats: ForgeWeaponStats, locale: Locale, t: ForgeDict): string {
  const properties = stats.properties ?? [];
  return properties.length ? properties.map((p) => propertyText(p, locale, t)).join(", ") : t.noProperties;
}

/** El dominio de un arma («rozar», «Graze»), o `undefined` si no tiene. */
export const masteryText = (stats: ForgeWeaponStats, t: ForgeDict) => (stats.mastery ? (lookup(t.masteries, stats.mastery) ?? stats.mastery) : undefined);

/**
 * La CA de una armadura según su sección, como en la tabla de la SRD: «11 + mod. de Des», «12 + mod. de Des (máx. 2)»,
 * «16» o, en un escudo, «+2».
 */
export function acText(section: string, ac: number, t: ForgeDict): string {
  return (lookup(t.acValues, section) ?? "{n}").replace("{n}", String(ac));
}

/** Lo que tarda ponerse y quitarse una armadura: sale de la sección (`docs/specs/forge.md`, «`stats` según la categoría»). */
export const donDoffText = (section: string, t: ForgeDict) => lookup(t.donDoffTimes, section);

/** El nombre de una categoría en singular: «Arma», «Objeto mágico». */
export const categoryName = (category: string, t: ForgeDict) => lookup(t.categories, category) ?? category;

/** El título de una sección en la lista, en plural: «Armas marciales cuerpo a cuerpo», «Anillos». */
export function sectionTitle(category: string, section: string, t: ForgeDict): string {
  const sections = Object.hasOwn(t.sections, category) ? t.sections[category as keyof ForgeDict["sections"]] : undefined;
  return (sections && lookup(sections, section)) ?? section;
}

/** Qué es un objeto, en singular: «Arma marcial cuerpo a cuerpo», «Armadura pesada», «Objeto maravilloso». */
export function itemKind(category: string, section: string, t: ForgeDict): string {
  const items = Object.hasOwn(t.items, category) ? t.items[category as keyof ForgeDict["items"]] : undefined;
  return (items && lookup(items, section)) ?? categoryName(category, t);
}

/** La rareza para la lista y los filtros: «Raro», «Varía». */
export const rarityName = (rarity: string, t: ForgeDict) => lookup(t.rarities, rarity) ?? rarity;

/**
 * Qué es un objeto mágico con su rareza, como en la SRD: «Objeto maravilloso, raro», «Varita, rara», «Wondrous Item,
 * Rare». La rareza concuerda con el objeto: las secciones de `t.feminine` la llevan en femenino.
 */
export function kindWithRarity(section: string, rarity: string, t: ForgeDict): string {
  const forms = (t.feminine as readonly string[]).includes(section) ? t.rarityLineFeminine : t.rarityLine;
  return t.kindWithRarity.replace("{kind}", itemKind("magic", section, t)).replace("{rarity}", lookup(forms, rarity) ?? rarity);
}

/** La línea de arriba de la tarjeta: qué es, y en un objeto mágico con rareza, su rareza. */
export function kindLine(item: Pick<ForgeSummary, "category" | "section" | "rarity">, t: ForgeDict): string {
  if (item.category === "magic" && item.rarity) return kindWithRarity(item.section, item.rarity, t);
  return itemKind(item.category, item.section, t);
}

/** La CA corta para la lista: «CA 16», «CA +2». */
export function acShort(section: string, stats: ForgeStats, t: ForgeDict): string | undefined {
  if (!isArmorStats(stats)) return undefined;
  return t.acShort.replace("{ac}", section === "shield" ? `+${stats.ac}` : String(stats.ac));
}

/** Las pestañas que se listan como tabla: armas y armaduras tienen pocos datos, todos cortos y comparables. */
export type TableCategory = "weapon" | "armor";
export const isTableCategory = (category: string): category is TableCategory => category === "weapon" || category === "armor";

/** Los encabezados de la tabla, después del nombre: una columna por dato, en el orden de la SRD. */
export function tableColumns(category: TableCategory, t: ForgeDict): string[] {
  return category === "weapon"
    ? [t.damage, t.properties, t.mastery, t.weight, t.cost]
    : [t.ac, t.columnStrength, t.columnStealth, t.weight, t.cost];
}

/** El ancho de cada columna, en %, con el nombre primero: igual en todas las secciones, así quedan alineadas. */
export const tableWidths = (category: TableCategory): number[] =>
  category === "weapon" ? [18, 14, 38, 11, 9, 10] : [26, 24, 13, 15, 11, 11];

/** Las celdas de una fila de la tabla, en el orden de `tableColumns`; un dato que falta va como «—». */
export function tableCells(item: ForgeSummary, locale: Locale, t: ForgeDict): string[] {
  const or = (value: string | number | undefined | null | false) => (value ? String(value) : t.emptyCell);
  const tail = [
    or(item.weight_lb !== null && weightText(item.weight_lb, locale, t)),
    or(item.cost_cp !== null && costText(item.cost_cp, locale, t)),
  ];
  const stats = item.stats;
  if (item.category === "weapon") {
    if (!isWeaponStats(stats)) return [t.emptyCell, t.emptyCell, t.emptyCell, ...tail];
    const properties = stats.properties?.length ? propertiesText(stats, locale, t) : undefined;
    return [damageText(stats, locale, t), or(properties), or(masteryText(stats, t)), ...tail];
  }
  if (!isArmorStats(stats)) return [t.emptyCell, t.emptyCell, t.emptyCell, ...tail];
  return [
    acText(item.section, stats.ac, t),
    or(stats.strength && t.strengthValue.replace("{n}", String(stats.strength))),
    or(stats.stealth_disadvantage && t.stealthDisadvantageShort),
    ...tail,
  ];
}

/**
 * Lo que la fila de la lista muestra a la derecha del nombre, sin abrir la tarjeta: el daño de un arma («2d6
 * cortante»), la CA de una armadura, la rareza de un objeto mágico y el precio de lo demás.
 */
export function rowDetail(item: ForgeSummary, locale: Locale, t: ForgeDict): string | undefined {
  switch (item.category) {
    case "weapon":
      return isWeaponStats(item.stats) ? damageText(item.stats, locale, t) : undefined;
    case "armor":
      return acShort(item.section, item.stats, t);
    case "magic":
      return item.rarity ? rarityName(item.rarity, t) : undefined;
    default:
      return item.cost_cp === null ? undefined : costText(item.cost_cp, locale, t);
  }
}
