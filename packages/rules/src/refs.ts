/**
 * Referencias a contenido que vive en la base de datos (conjuros, dotes) y rasgos con nombre.
 * En el payload viaja el id entero de la base (`spells: [3, 18]`) para no gastar tokens; si es homebrew y no está
 * en la base, viaja la información mínima en línea. Los ids se resuelven con un `Catalog` que arma la app desde la DB.
 */
import { asList, asText } from "./normalize";

/** Conjuro homebrew (o ya resuelto desde la base). `lvl` 0 es truco. */
export interface SpellInfo {
  name: string;
  lvl: number;
  /** Tiempo de lanzamiento: "1 acción". */
  time?: string;
  range?: string;
  conc?: boolean;
  ritual?: boolean;
  /** Requiere componente material. */
  mat?: boolean;
  notes?: string;
}

export interface FeatInfo { name: string; desc?: string }

/** Entrada del herbolario: en el equipo solo se muestra el nombre. */
export interface HerbInfo { name: string }

/** Id entero de la base, o la información en línea si no está en la base. */
export type SpellRef = number | SpellInfo;
export type FeatRef = number | FeatInfo;
/**
 * Un elemento del equipo: texto, o una referencia con tipo a una tarjeta (`{ herb: 3 }`). El tipo va en la
 * referencia porque cada tabla tiene sus ids y el equipo mezcla tablas (`docs/specs/herbarium.md`, decisión 10).
 */
export type GearRef = string | { herb: number };

/** Lo que la app trae de la base para los ids de una ficha. */
export interface Catalog {
  spells?: Readonly<Record<number, SpellInfo>>;
  feats?: Readonly<Record<number, FeatInfo>>;
  herbs?: Readonly<Record<number, HerbInfo>>;
}

/** Rasgo con nombre: de clase, de oficio, de monstruo. */
export interface TraitPayload { name: string; desc?: string }

const items = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : raw == null ? [] : [raw]);
/** Id de la base: entero positivo. Tolera `"3"` (un modelo puede mandarlo como texto); `"sp_x"` ya no es id. */
const asId = (x: unknown): number | undefined => {
  const n = typeof x === "number" ? x : typeof x === "string" && /^\s*\d+\s*$/.test(x) ? Number(x) : NaN;
  return Number.isInteger(n) && n >= 1 ? n : undefined;
};
const asRecord = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

export function readSpellRefs(raw: unknown, warnings: string[]): SpellRef[] {
  const seen = new Set<number>();
  return items(raw).flatMap((x): SpellRef[] => {
    const id = asId(x);
    if (id !== undefined) {
      if (seen.has(id)) return [];
      seen.add(id);
      return [id];
    }
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push("spells: conjuro sin id ni nombre; se descarta.");
      return [];
    }
    const lvl = Math.round(Number(o.lvl ?? 0));
    const valid = Number.isFinite(lvl) && lvl >= 0 && lvl <= 9;
    if (!valid) warnings.push(`spells.${name}: nivel «${String(o.lvl)}» inválido; queda como truco.`);
    const spell: SpellInfo = { name, lvl: valid ? lvl : 0 };
    const time = asText(o.time, 40);
    const range = asText(o.range, 40);
    const notes = asText(o.notes, 200);
    if (time) spell.time = time;
    if (range) spell.range = range;
    if (o.conc === true) spell.conc = true;
    if (o.ritual === true) spell.ritual = true;
    if (o.mat === true) spell.mat = true;
    if (notes) spell.notes = notes;
    return [spell];
  });
}

export function readFeatRefs(raw: unknown, warnings: string[]): FeatRef[] {
  const seen = new Set<number>();
  return items(raw).flatMap((x): FeatRef[] => {
    const id = asId(x);
    if (id !== undefined) {
      if (seen.has(id)) return [];
      seen.add(id);
      return [id];
    }
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push("feats: dote sin id ni nombre; se descarta.");
      return [];
    }
    const desc = asText(o.desc);
    return [desc ? { name, desc } : { name }];
  });
}

/**
 * El equipo: `{ herb: id }` queda como referencia; el texto se parte por `,`, `;` y salto de línea, como siempre
 * (`asList`). Sin repetidos. Una referencia rota (sin id válido) se descarta con aviso.
 */
export function readGearRefs(raw: unknown, warnings: string[]): GearRef[] {
  const seenText = new Set<string>();
  const seenHerbs = new Set<number>();
  return items(raw).flatMap((x): GearRef[] => {
    if (x && typeof x === "object" && !Array.isArray(x)) {
      const id = asId((x as Record<string, unknown>).herb);
      if (id === undefined) {
        warnings.push("gear: referencia sin id del herbolario; se descarta.");
        return [];
      }
      if (seenHerbs.has(id)) return [];
      seenHerbs.add(id);
      return [{ herb: id }];
    }
    return asList(x).filter((t) => !seenText.has(t) && seenText.add(t));
  });
}

/** "Nombre: descripción" → `{ name, desc }`; sin ": " es solo el nombre. */
export function traitFromLine(line: string): TraitPayload {
  const i = line.indexOf(": ");
  return i > 0 ? { name: line.slice(0, i).trim(), desc: line.slice(i + 2).trim() } : { name: line.trim() };
}

/** Rasgos como lista de `{ name, desc? }`. Tolera también texto: cada línea es un rasgo "Nombre: descripción". */
export function readTraits(raw: unknown, field: string, warnings: string[]): TraitPayload[] {
  const list = typeof raw === "string" ? raw.split("\n") : items(raw);
  return list.flatMap((x): TraitPayload[] => {
    if (typeof x === "string") return x.trim() ? [traitFromLine(x)] : [];
    const o = asRecord(x);
    const name = asText(o.name, 80);
    if (!name) {
      warnings.push(`${field}: rasgo sin nombre; se descarta.`);
      return [];
    }
    const desc = asText(o.desc);
    return [desc ? { name, desc } : { name }];
  });
}

/** "Nombre: descripción" por línea, para los campos de texto de la hoja. */
export const traitsAsText = (traits: readonly TraitPayload[]) =>
  traits.map((t) => (t.desc ? `${t.name}: ${t.desc}` : t.name)).join("\n");

/** Nombre comparable: sin mayúsculas ni espacios de más. "  Bola  de Fuego " y "bola de fuego" son el mismo. */
const nameKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** Si dos nombres son el mismo para la hoja (sin mayúsculas ni espacios de más). `undefined` no coincide con nada. */
export const sameName = (a: string | undefined, b: string) => a !== undefined && nameKey(a) === nameKey(b);

/**
 * Lee un JSON de referencias de la hoja (`{ "<fila o nombre>": id }`). Lo que no es un id válido se descarta, y un
 * JSON roto es como no tener referencias.
 */
export function readSheetRefs(raw: string | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).flatMap(([k, v]) => {
        const id = asId(v);
        return id === undefined ? [] : [[k, id]];
      }),
    );
  } catch {
    return {};
  }
}

/**
 * Al revés del catálogo: de un nombre (tal como lo muestra la hoja) a su id. Así, guardar desde la hoja conserva
 * los ids en vez de convertir cada conjuro de la base en homebrew. Un nombre que no está devuelve `undefined`.
 */
export function idByName(entries: Readonly<Record<number, { name: string }>> | undefined): (name: string) => number | undefined {
  const byName = new Map<string, number>();
  for (const [id, entry] of Object.entries(entries ?? {})) {
    const n = Number(id);
    // Si dos ids comparten nombre, gana el primero: igual se conserva un id válido.
    if (Number.isInteger(n) && n >= 1 && !byName.has(nameKey(entry.name))) byName.set(nameKey(entry.name), n);
  }
  return (name) => byName.get(nameKey(name));
}

/**
 * A qué conjuro del catálogo apunta una fila de la hoja: a su referencia (`extra.spell_refs`) mientras el nombre
 * siga siendo el de ese id; si no, al id que tenga ese nombre. `undefined` si es texto escrito a mano. `byName` se
 * puede pasar armado para no indexar el catálogo una vez por fila.
 */
export function spellRowId(
  spells: Readonly<Record<number, { name: string }>> | undefined,
  ref: number | undefined,
  name: string,
  byName: (name: string) => number | undefined = idByName(spells),
): number | undefined {
  return (ref !== undefined && sameName(spells?.[ref]?.name, name) ? ref : undefined) ?? byName(name);
}

/** Los ids de una lista de referencias: lo que hay que pedirle a la base. */
export const idsOf = (refs: readonly (number | object)[]) => refs.filter((r): r is number => typeof r === "number");
