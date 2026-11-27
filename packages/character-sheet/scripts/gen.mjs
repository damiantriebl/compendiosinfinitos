#!/usr/bin/env node
/**
 * Codegen de la hoja (T2). Lee `source/dnd-2024-sheet.map.json` (fuente de verdad) y el PDF
 * original, y escribe:
 *   - src/generated/fields.gen.ts           FIELDS, FieldKey, FIELDS_BY_KEY, SECTIONS, ACCESSIBLE_NAME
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
 *   - on: estado "activado" de cada casilla, la clave de /AP /N distinta de /Off (sin "/").
 *     Se lee con scripts/read_checkboxes.py (pypdf del python3 del sistema).
 */
/* global process */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
/** Nombre corto de cada tabla para el nombre accesible de sus celdas. */
const SHORT_TABLE_NAME = { weapons_and_cantrips: "Armas", cantrips_and_spells: "Conjuros" };

/** Aplica la regla de multilínea (ver cabecera). */
export function isMultiline(pdfId, bbox) {
  return pdfId.startsWith("textarea_") && bbox[3] > MIN_MULTILINE_HEIGHT;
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
    if (raw.shape) {
      if (!SHAPES.has(raw.shape)) throw new Error(`forma desconocida en ${raw.key}: ${raw.shape}`);
      field.shape = raw.shape;
    }
    if (raw.role) field.role = raw.role;
    output.push({ field, baseName: extra.name, sectionTitle: extra.title });
  };

  for (const page of map.pages) {
    for (const s of page.sections) {
      if (s.page !== page.page) throw new Error(`sección ${s.key} con página inconsistente`);
      const base = { page: page.page, section: s.key, title: s.title };
      const info = { title: s.title, page: page.page };
      if (s.kind === "table") {
        info.table = true;
        info.columns = s.columns;
        info.rows = s.rows.length;
        const short = SHORT_TABLE_NAME[s.key] ?? s.title;
        for (const row of s.rows) {
          row.cells.forEach((c, i) => {
            const column = s.columns?.[i] ?? c.label;
            convert(c, {
              ...base,
              key: `${s.key}.${row.row}.${c.key}`,
              name: `${short}, fila ${row.row}, ${column}`,
            });
          });
        }
      } else {
        for (const f of s.fields) convert(f, { ...base, key: f.key, name: null });
      }
      sections.push([s.key, info]);
    }
  }

  // Nombre accesible: label, o "<sección>: <label>" si el label se repite fuera de tablas.
  const repeats = new Map();
  for (const { field, baseName } of output) {
    if (baseName === null) repeats.set(field.label, (repeats.get(field.label) ?? 0) + 1);
  }
  const fields = output.map(({ field, baseName, sectionTitle }) => ({
    ...field,
    accessibleName:
      baseName ?? (repeats.get(field.label) > 1 ? `${sectionTitle}: ${field.label}` : field.label),
  }));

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
  return { fields, sections };
}

const js = (v) => JSON.stringify(v);

function tsText(fields, sections) {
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
  return `// ${HEADER}
// Fuente: packages/character-sheet/source/dnd-2024-sheet.map.json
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
  page: 1 | 2;
  table?: true;
  columns?: readonly string[];
  rows?: number;
}

/** Secciones del mapa, en orden. */
export const SECTIONS: Readonly<Record<string, SectionInfo>> = {
${secs.join("\n")}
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
export function generate(map, checkboxes) {
  const { fields, sections } = flatten(map);
  const output = {
    [OUTPUTS.ts]: tsText(fields, sections),
    [OUTPUTS.schema]: schemaText(fields),
  };
  if (checkboxes) {
    output[OUTPUTS.py] = pyText(fields, checkboxes);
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
    output = execFileSync("python3", ["-I", READER_PATH, pdfPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 16 * 1024 * 1024,
    });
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
