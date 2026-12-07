#!/usr/bin/env node
/**
 * Codegen de la hoja (T2). Lee `source/dnd-2024-sheet.map.json` (fuente de verdad) y el PDF
 * original, y escribe:
 *   - src/generated/fields.gen.ts           FIELDS, FieldKey, FIELDS_BY_KEY, SECTIONS, ACCESSIBLE_NAME, y los textos
 *                                           por idioma: FIELD_LABELS, ACCESSIBLE_NAMES, SECTION_TEXTS
 *   - src/generated/sheet.schema.json       JSON Schema (draft 2020-12) de un personaje
 *   - apps/api/character_sheet/fields.py    FIELDS = {clave: {pdf_id, type, on}} para volcar al PDF
 *   - apps/api/character_sheet/__init__.py
 *
 * Uso: `pnpm --filter @repo/character-sheet gen`. `generate()` es pura (devuelve los textos); el CLI
 * solo lee las entradas y escribe. El test `src/generated/fields.test.ts` comprueba que lo
 * commiteado coincide con lo que genera.
 *
 * Reglas:
 *   - Claves: las del mapa; en tablas, `<sección>.<fila>.<celda>`.
 *   - Orden: el del mapa (página → sección → fila → celda).
 *   - shape: "diamond" | "circle", igual que en el mapa.
 *   - multiline (REGLA): el pdf_id empieza con `textarea_` Y el alto del bbox es > 24 pt
 *     (más de ~2 líneas de 12 pt). Así quedan de una línea las notas de armas (11 pt),
 *     las notas de conjuros (16 pt) y "Herramientas" (21 pt, que el brief describe como
 *     línea), aunque en el PDF sean textarea_. Un campo text_ nunca es multilínea.
 *   - ACCESSIBLE_NAME (único en toda la hoja): en tablas "<tabla corta>, fila N, <columna>";
 *     fuera de tablas el label del mapa, o "<título de sección>: <label>" si el label se repite.
 *   - Páginas propias: una página con `"pdf": false` (la 3, historia completa y tesoro) no existe en el PDF
 *     original. Sus `pdf_id` son sintéticos (`textarea_p3_…`) y sus campos no van a fields.py.
 *   - Idiomas: el mapa está en español. Las traducciones viven en `source/i18n/<idioma>.json`, por clave:
 *     `labels` (campos fuera de tablas), `cells` (celdas de tabla, iguales en todas las filas), `sections`
 *     (títulos), `columns` (encabezados de tabla), `tables` (nombre corto para el nombre accesible) y `row`
 *     ("fila"). Los nombres accesibles de cada idioma siguen la misma regla y tienen que ser únicos en ese
 *     idioma. Si falta o sobra una clave en una traducción, el codegen falla (`checkTranslations`).
 *   - on: estado "activado" de cada casilla, la clave de /AP /N distinta de /Off (sin "/").
 *     Se lee con scripts/read_checkboxes.py y pypdf, del entorno de apps/api (ver scripts/python.mjs).
 */
/* global process */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runPython } from "./python.mjs";

const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = resolve(PACKAGE_DIR, "../..");

export const MAP_PATH = join(PACKAGE_DIR, "source/dnd-2024-sheet.map.json");
export const PDF_PATH = join(ROOT, "apps/api/assets/hoja-dnd-2024.pdf");
const READER_PATH = join(PACKAGE_DIR, "scripts/read_checkboxes.py");

/** Salidas, relativas a la raíz del monorepo. */
export const OUTPUTS = {
  ts: "packages/character-sheet/src/generated/fields.gen.ts",
  schema: "packages/character-sheet/src/generated/sheet.schema.json",
  py: "apps/api/character_sheet/fields.py",
  pyInit: "apps/api/character_sheet/__init__.py",
};

const HEADER = "GENERADO por scripts/gen.mjs — no editar";
const MIN_MULTILINE_HEIGHT = 24;
const SHAPES = new Set(["diamond", "circle"]);
const TYPES = new Set(["text", "checkbox"]);
/** Nombre corto de cada tabla para el nombre accesible de sus celdas (español; el resto, en su JSON). */
const SHORT_TABLE_NAME = { weapons_and_cantrips: "Armas", cantrips_and_spells: "Conjuros" };
const ROW_WORD = "fila";

/** Idiomas traducidos (el español es el del mapa). Coincide con `LOCALES` de `@repo/i18n`. */
export const TRANSLATED_LOCALES = ["en", "pt"];
export const TRANSLATIONS_DIR = join(PACKAGE_DIR, "source/i18n");

/** Aplica la regla de multilínea (ver cabecera). */
export function isMultiline(pdfId, bbox) {
  return pdfId.startsWith("textarea_") && bbox[3] > MIN_MULTILINE_HEIGHT;
}

/** Las claves que una traducción tiene que cubrir, sacadas del mapa. */
function requiredKeys(map) {
  const keys = { labels: [], cells: {}, sections: [], columns: {}, tables: [] };
  for (const page of map.pages) {
    for (const s of page.sections) {
      keys.sections.push(s.key);
      if (s.kind === "table") {
        keys.tables.push(s.key);
        keys.cells[s.key] = [...new Set(s.rows.flatMap((r) => r.cells.map((c) => c.key)))];
        keys.columns[s.key] = s.columns?.length ?? 0;
      } else {
        for (const f of s.fields) keys.labels.push(f.key);
      }
    }
  }
  return keys;
}

/**
 * Problemas de una traducción frente al mapa: claves que faltan, que sobran, textos vacíos y columnas de menos
 * o de más. Lista vacía = completa.
 * @param {any} map
 * @param {any} translation contenido de source/i18n/<idioma>.json
 * @returns {string[]}
 */
export function checkTranslations(map, translation) {
  const keys = requiredKeys(map);
  const problems = [];
  const isText = (v) => typeof v === "string" && v.trim() !== "";
  const compare = (where, expected, actual = {}) => {
    for (const k of expected) if (!isText(actual[k])) problems.push(`falta ${where}.${k}`);
    for (const k of Object.keys(actual)) if (!expected.includes(k)) problems.push(`sobra ${where}.${k}`);
  };
  if (!isText(translation?.row)) problems.push("falta row");
  compare("labels", keys.labels, translation?.labels);
  compare("sections", keys.sections, translation?.sections);
  compare("tables", keys.tables, translation?.tables);
  for (const t of keys.tables) {
    compare(`cells.${t}`, keys.cells[t], translation?.cells?.[t]);
    const columns = translation?.columns?.[t] ?? [];
    if (columns.length !== keys.columns[t] || !columns.every(isText)) {
      problems.push(`columns.${t}: se esperaban ${keys.columns[t]} textos`);
    }
  }
  for (const k of Object.keys(translation?.cells ?? {})) if (!keys.tables.includes(k)) problems.push(`sobra cells.${k}`);
  for (const k of Object.keys(translation?.columns ?? {})) {
    if (!keys.tables.includes(k)) problems.push(`sobra columns.${k}`);
  }
  return problems;
}

/** Lee `source/i18n/<idioma>.json` de cada idioma traducido. */
export function readTranslations(dir = TRANSLATIONS_DIR) {
  return Object.fromEntries(
    TRANSLATED_LOCALES.map((l) => [l, JSON.parse(readFileSync(join(dir, `${l}.json`), "utf8"))]),
  );
}

/** El español, con la misma forma que las traducciones, a partir del mapa. */
function spanishTexts(map) {
  const out = { row: ROW_WORD, tables: SHORT_TABLE_NAME, labels: {}, cells: {}, sections: {}, columns: {} };
  for (const page of map.pages) {
    for (const s of page.sections) {
      out.sections[s.key] = s.title;
      if (s.kind === "table") {
        out.columns[s.key] = s.columns ?? [];
        out.cells[s.key] = Object.fromEntries(s.rows.flatMap((r) => r.cells.map((c) => [c.key, c.label])));
      } else {
        for (const f of s.fields) out.labels[f.key] = f.label;
      }
    }
  }
  return out;
}

/**
 * Label y nombre accesible de cada campo en un idioma (misma regla que ACCESSIBLE_NAME). Lanza si un nombre
 * accesible se repite.
 */
function localizeFields(fields, texts, locale) {
  const labelOf = (f) => (f.table ? texts.cells[f.field.section][f.cell] : texts.labels[f.field.key]);
  const repeats = new Map();
  for (const f of fields) if (!f.table) repeats.set(labelOf(f), (repeats.get(labelOf(f)) ?? 0) + 1);
  const result = fields.map((f) => {
    const label = labelOf(f);
    const section = texts.sections[f.field.section];
    let name;
    if (f.table) {
      const column = texts.columns[f.field.section]?.[f.cellIndex] ?? label;
      name = `${texts.tables[f.field.section] ?? section}, ${texts.row} ${f.row}, ${column}`;
    } else {
      name = repeats.get(label) > 1 ? `${section}: ${label}` : label;
    }
    return { key: f.field.key, label, accessibleName: name };
  });
  const seen = new Set();
  for (const r of result) {
    if (seen.has(r.accessibleName)) throw new Error(`accessibleName repetido en ${locale}: ${r.accessibleName}`);
    seen.add(r.accessibleName);
  }
  return result;
}

/** Aplana el mapa a la lista de campos con forma de `Field` (+ `accessibleName`). */
export function flatten(map) {
  const output = [];
  const sections = [];
  const convert = (raw, extra) => {
    if (!TYPES.has(raw.type)) throw new Error(`tipo desconocido en ${raw.key}: ${raw.type}`);
    const field = {
      key: extra.key,
      label: raw.label,
      type: raw.type,
      multiline: raw.type === "text" && isMultiline(raw.pdf_id, raw.bbox),
      pdfId: raw.pdf_id,
      bbox: raw.bbox,
      page: extra.page,
      section: extra.section,
    };
    // Las páginas propias (`"pdf": false`, la 3) no están en el PDF original: no se vuelcan a él.
    // Solo para el codegen: no se escribe en fields.gen.ts.
    field.inPdf = extra.inPdf;
    if (raw.shape) {
      if (!SHAPES.has(raw.shape)) throw new Error(`forma desconocida en ${raw.key}: ${raw.shape}`);
      field.shape = raw.shape;
    }
    if (raw.role) field.role = raw.role;
    output.push({ field, table: extra.table, cell: extra.cell, cellIndex: extra.cellIndex, row: extra.row });
  };

  for (const page of map.pages) {
    for (const s of page.sections) {
      if (s.page !== page.page) throw new Error(`sección ${s.key} con página inconsistente`);
      const base = { page: page.page, section: s.key, inPdf: page.pdf !== false };
      const info = { title: s.title, page: page.page };
      if (s.kind === "table") {
        info.table = true;
        info.columns = s.columns;
        info.rows = s.rows.length;
        for (const row of s.rows) {
          row.cells.forEach((c, i) => {
            convert(c, { ...base, key: `${s.key}.${row.row}.${c.key}`, table: true, cell: c.key, cellIndex: i, row: row.row });
          });
        }
      } else {
        for (const f of s.fields) convert(f, { ...base, key: f.key, table: false });
      }
      sections.push([s.key, info]);
    }
  }

  // Nombre accesible en español; los demás idiomas usan la misma regla (`localizeFields`).
  const names = localizeFields(output, spanishTexts(map), "es");
  const fields = output.map(({ field }, i) => ({ ...field, accessibleName: names[i].accessibleName }));

  for (const prop of ["key", "pdfId", "accessibleName"]) {
    const seen = new Set();
    for (const f of fields) {
      if (seen.has(f[prop])) throw new Error(`${prop} repetido: ${f[prop]}`);
      seen.add(f[prop]);
    }
  }
  const total = map.stats?.fields_total;
  if (total !== undefined && total !== fields.length) {
    throw new Error(`el mapa declara ${total} campos y se encontraron ${fields.length}`);
  }
  return { fields, sections, entries: output };
}

const js = (v) => JSON.stringify(v);

function tsText(fields, sections, localized) {
  const lines = fields.map((f) => {
    const parts = [
      `key: ${js(f.key)}`,
      `label: ${js(f.label)}`,
      `type: ${js(f.type)}`,
      `multiline: ${f.multiline}`,
      `pdfId: ${js(f.pdfId)}`,
      `bbox: [${f.bbox.join(", ")}]`,
      `page: ${f.page}`,
      `section: ${js(f.section)}`,
    ];
    if (f.shape) parts.push(`shape: ${js(f.shape)}`);
    if (f.role) parts.push(`role: ${js(f.role)}`);
    return `  { ${parts.join(", ")} },`;
  });
  const keys = fields.map((f) => `  | ${js(f.key)}`);
  const names = fields.map((f) => `  ${js(f.key)}: ${js(f.accessibleName)},`);
  const secs = sections.map(([k, v]) => `  ${js(k)}: ${js(v)},`);
  // Textos por idioma: un bloque `<idioma>: { clave: texto }` por cada idioma traducido.
  const block = (locale, entries) =>
    `  ${locale}: {\n${entries.map(([k, v]) => `    ${js(k)}: ${js(v)},`).join("\n")}\n  },`;
  const perLocale = (value) =>
    TRANSLATED_LOCALES.map((l) => block(l, localized[l].fields.map((r) => [r.key, r[value]]))).join("\n");
  const sectionTexts = TRANSLATED_LOCALES.map((l) => block(l, localized[l].sections)).join("\n");
  return `// ${HEADER}
// Fuente: packages/character-sheet/source/dnd-2024-sheet.map.json y source/i18n/*.json
import type { Localized } from "@repo/i18n";
import type { Field } from "../types";

/** Clave de cada uno de los ${fields.length} campos de la hoja. */
export type FieldKey =
${keys.join("\n")};

/** Los ${fields.length} campos, en orden de página / sección / fila / celda. */
export const FIELDS: readonly (Field & { key: FieldKey })[] = [
${lines.join("\n")}
];

export const FIELDS_BY_KEY: Readonly<Record<FieldKey, Field & { key: FieldKey }>> =
  Object.fromEntries(FIELDS.map((f) => [f.key, f])) as Record<FieldKey, Field & { key: FieldKey }>;

/** Nombre accesible único de cada campo (aria-label). En tablas: "Armas, fila 3, Daño y tipo". */
export const ACCESSIBLE_NAME: Readonly<Record<FieldKey, string>> = {
${names.join("\n")}
};

export interface SectionInfo {
  title: string;
  page: 1 | 2 | 3;
  table?: true;
  columns?: readonly string[];
  rows?: number;
}

/** Secciones del mapa, en orden. */
export const SECTIONS: Readonly<Record<string, SectionInfo>> = {
${secs.join("\n")}
};

/** Textos de una sección en un idioma: título y, en tablas, encabezados de columna. */
export interface SectionText {
  title: string;
  columns?: readonly string[];
}

/** Label de cada campo por idioma. El español es el del mapa (igual a \`FIELDS[i].label\`). */
export const FIELD_LABELS: Localized<Readonly<Record<FieldKey, string>>> = {
  es: Object.fromEntries(FIELDS.map((f) => [f.key, f.label])) as Record<FieldKey, string>,
${perLocale("label")}
};

/** Nombre accesible único de cada campo por idioma. En tablas: "Weapons, row 3, Damage & Type". */
export const ACCESSIBLE_NAMES: Localized<Readonly<Record<FieldKey, string>>> = {
  es: ACCESSIBLE_NAME,
${perLocale("accessibleName")}
};

/** Título (y columnas, en tablas) de cada sección por idioma. */
export const SECTION_TEXTS: Localized<Readonly<Record<string, SectionText>>> = {
  es: Object.fromEntries(
    Object.entries(SECTIONS).map(([k, s]) => [k, s.columns ? { title: s.title, columns: s.columns } : { title: s.title }]),
  ),
${sectionTexts}
};
`;
}

function schemaText(fields) {
  const values = {};
  for (const f of fields) {
    values[f.key] = {
      type: f.type === "checkbox" ? "boolean" : "string",
      title: f.accessibleName,
    };
  }
  const schema = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://repo.local/character-sheet/sheet.schema.json",
    $comment: HEADER,
    title: "Personaje D&D 2024 (hoja de personaje)",
    type: "object",
    required: ["version", "values"],
    additionalProperties: false,
    properties: {
      version: { const: 1 },
      values: { type: "object", additionalProperties: false, properties: values },
    },
  };
  return `${JSON.stringify(schema, null, 2)}\n`;
}

const py = (v) => (v === null || v === undefined ? "None" : JSON.stringify(v));

function pyText(fields, checkboxes) {
  const lines = fields.map((f) => {
    const pdf = checkboxes[f.pdfId];
    if (!pdf) throw new Error(`el campo ${f.key} (${f.pdfId}) no existe en el PDF`);
    const expectedFt = f.type === "checkbox" ? "/Btn" : "/Tx";
    if (pdf.ft !== expectedFt) {
      throw new Error(`el campo ${f.key} (${f.pdfId}) es ${pdf.ft} en el PDF, se esperaba ${expectedFt}`);
    }
    if (f.type === "checkbox" && !pdf.on) throw new Error(`la casilla ${f.pdfId} no tiene estado "on"`);
    return `    ${js(f.key)}: {"pdf_id": ${js(f.pdfId)}, "type": ${js(f.type)}, "on": ${py(f.type === "checkbox" ? pdf.on : null)}},`;
  });
  const leftovers = Object.keys(checkboxes).filter((id) => !fields.some((f) => f.pdfId === id));
  if (leftovers.length) throw new Error(`campos del PDF sin mapear: ${leftovers.join(", ")}`);
  return `# ${HEADER}
"""Campos de la hoja de personaje D&D 2024 para volcar valores al PDF original.

\`on\` es el valor de una casilla activada (nombre del estado /AP /N distinto de /Off, sin la
barra; con pypdf se pasa como NameObject("/" + on)). En los campos de texto es None.
"""

from typing import Literal, TypedDict


class Field(TypedDict):
    pdf_id: str
    type: Literal["text", "checkbox"]
    on: str | None


FIELDS: dict[str, Field] = {
${lines.join("\n")}
}
`;
}

const pyInitText = `# ${HEADER}
from .fields import FIELDS

__all__ = ["FIELDS"]
`;

/**
 * Función pura: dado el mapa y los campos leídos del PDF, devuelve el contenido de cada
 * archivo generado, indexado por su ruta relativa a la raíz del monorepo.
 * @param {any} map contenido de dnd-2024-sheet.map.json
 * @param {Record<string, {ft: string, on: string | null}> | null} checkboxes salida de read_checkboxes.py; null omite los .py
 */
export function generate(map, checkboxes, translations = readTranslations()) {
  const { fields, sections, entries } = flatten(map);
  const localized = {};
  for (const locale of TRANSLATED_LOCALES) {
    const t = translations[locale];
    const problems = checkTranslations(map, t);
    if (problems.length) throw new Error(`traducción ${locale} incompleta: ${problems.join("; ")}`);
    localized[locale] = {
      fields: localizeFields(entries, t, locale),
      sections: sections.map(([k, v]) => [k, v.table ? { title: t.sections[k], columns: t.columns[k] } : { title: t.sections[k] }]),
    };
  }
  const output = {
    [OUTPUTS.ts]: tsText(fields, sections, localized),
    [OUTPUTS.schema]: schemaText(fields),
  };
  if (checkboxes) {
    output[OUTPUTS.py] = pyText(fields.filter((f) => f.inPdf), checkboxes);
    output[OUTPUTS.pyInit] = pyInitText;
  }
  return output;
}

export function readMap(path = MAP_PATH) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Lee los campos del PDF con pypdf. Lanza un error claro si no se puede. */
export function readCheckboxes(pdfPath = PDF_PATH) {
  let output;
  try {
    output = runPython([READER_PATH, pdfPath]);
  } catch (e) {
    const detail = e.stderr?.toString().trim() || e.message;
    throw new Error(`No se pudieron leer las casillas del PDF (${pdfPath}): ${detail}`, { cause: e });
  }
  return JSON.parse(output);
}

function main() {
  const texts = generate(readMap(), readCheckboxes());
  for (const [path, text] of Object.entries(texts)) {
    const absolute = join(ROOT, path);
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, text);
    console.log(`escrito ${path}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(`gen: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
