#!/usr/bin/env node
/**
 * Codegen de la hoja (T2). Lee `fuente/hoja-dnd-2024.map.json` (fuente de verdad) y el PDF
 * original, y escribe:
 *   - src/generado/campos.gen.ts      CAMPOS, ClaveCampo, CAMPOS_POR_CLAVE, SECCIONES, NOMBRE_ACCESIBLE
 *   - src/generado/hoja.schema.json   JSON Schema (draft 2020-12) de un personaje
 *   - apps/api/hoja/campos.py         CAMPOS = {clave: {pdf_id, tipo, on}} para volcar al PDF
 *   - apps/api/hoja/__init__.py
 *
 * Uso: `pnpm --filter @repo/hoja gen`. `generar()` es pura (devuelve los textos); el CLI
 * solo lee las entradas y escribe. El test `src/generado/campos.test.ts` comprueba que lo
 * commiteado coincide con lo que genera.
 *
 * Reglas:
 *   - Claves: las del mapa; en tablas, `<seccion>.<fila>.<celda>`.
 *   - Orden: el del mapa (página → sección → fila → celda).
 *   - forma: diamond → "rombo", circle → "circulo".
 *   - multilinea (REGLA): el pdf_id empieza con `textarea_` Y el alto del bbox es > 24 pt
 *     (más de ~2 líneas de 12 pt). Así quedan de una línea las notas de armas (11 pt),
 *     las notas de conjuros (16 pt) y "Herramientas" (21 pt, que el brief describe como
 *     línea), aunque en el PDF sean textarea_. Un campo text_ nunca es multilínea.
 *   - NOMBRE_ACCESIBLE (único en toda la hoja): en tablas "<tabla corta>, fila N, <columna>";
 *     fuera de tablas el label del mapa, o "<título de sección>: <label>" si el label se repite.
 *   - on: estado "activado" de cada casilla, la clave de /AP /N distinta de /Off (sin "/").
 *     Se lee con scripts/leer_casillas.py (pypdf del python3 del sistema).
 */
/* global process */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR_PAQUETE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RAIZ = resolve(DIR_PAQUETE, "../..");

export const RUTA_MAPA = join(DIR_PAQUETE, "fuente/hoja-dnd-2024.map.json");
export const RUTA_PDF = join(RAIZ, "apps/api/assets/hoja-dnd-2024.pdf");
const RUTA_LECTOR = join(DIR_PAQUETE, "scripts/leer_casillas.py");

/** Salidas, relativas a la raíz del monorepo. */
export const SALIDAS = {
  ts: "packages/hoja/src/generado/campos.gen.ts",
  schema: "packages/hoja/src/generado/hoja.schema.json",
  py: "apps/api/hoja/campos.py",
  pyInit: "apps/api/hoja/__init__.py",
};

const CABECERA = "GENERADO por scripts/gen.mjs — no editar";
const ALTO_MIN_MULTILINEA = 24;
const FORMAS = { diamond: "rombo", circle: "circulo" };
const TIPOS = { text: "texto", checkbox: "casilla" };
/** Nombre corto de cada tabla para el nombre accesible de sus celdas. */
const TABLA_CORTA = { armas_y_trucos: "Armas", trucos_y_conjuros: "Conjuros" };

/** Aplica la regla de multilínea (ver cabecera). */
export function esMultilinea(pdfId, bbox) {
  return pdfId.startsWith("textarea_") && bbox[3] > ALTO_MIN_MULTILINEA;
}

/** Aplana el mapa a la lista de campos con forma de `Campo` (+ `nombreAccesible`). */
export function aplanar(mapa) {
  const salida = [];
  const secciones = [];
  const convertir = (crudo, extra) => {
    const tipo = TIPOS[crudo.type];
    if (!tipo) throw new Error(`tipo desconocido en ${crudo.key}: ${crudo.type}`);
    const campo = {
      key: extra.key,
      label: crudo.label,
      tipo,
      multilinea: tipo === "texto" && esMultilinea(crudo.pdf_id, crudo.bbox),
      pdfId: crudo.pdf_id,
      bbox: crudo.bbox,
      pagina: extra.pagina,
      seccion: extra.seccion,
    };
    if (crudo.shape) {
      const forma = FORMAS[crudo.shape];
      if (!forma) throw new Error(`forma desconocida en ${crudo.key}: ${crudo.shape}`);
      campo.forma = forma;
    }
    if (crudo.role) campo.rol = crudo.role;
    salida.push({ campo, nombreBase: extra.nombre, tituloSeccion: extra.titulo });
  };

  for (const pagina of mapa.pages) {
    for (const s of pagina.sections) {
      if (s.page !== pagina.page) throw new Error(`sección ${s.key} con página inconsistente`);
      const base = { pagina: pagina.page, seccion: s.key, titulo: s.title };
      const info = { titulo: s.title, pagina: pagina.page };
      if (s.kind === "table") {
        info.tabla = true;
        info.columnas = s.columns;
        info.filas = s.rows.length;
        const corta = TABLA_CORTA[s.key] ?? s.title;
        for (const fila of s.rows) {
          fila.cells.forEach((c, i) => {
            const columna = s.columns?.[i] ?? c.label;
            convertir(c, {
              ...base,
              key: `${s.key}.${fila.row}.${c.key}`,
              nombre: `${corta}, fila ${fila.row}, ${columna}`,
            });
          });
        }
      } else {
        for (const f of s.fields) convertir(f, { ...base, key: f.key, nombre: null });
      }
      secciones.push([s.key, info]);
    }
  }

  // Nombre accesible: label, o "<sección>: <label>" si el label se repite fuera de tablas.
  const repeticiones = new Map();
  for (const { campo, nombreBase } of salida) {
    if (nombreBase === null) repeticiones.set(campo.label, (repeticiones.get(campo.label) ?? 0) + 1);
  }
  const campos = salida.map(({ campo, nombreBase, tituloSeccion }) => ({
    ...campo,
    nombreAccesible:
      nombreBase ??
      (repeticiones.get(campo.label) > 1 ? `${tituloSeccion}: ${campo.label}` : campo.label),
  }));

  for (const prop of ["key", "pdfId", "nombreAccesible"]) {
    const vistos = new Set();
    for (const c of campos) {
      if (vistos.has(c[prop])) throw new Error(`${prop} repetido: ${c[prop]}`);
      vistos.add(c[prop]);
    }
  }
  const total = mapa.stats?.fields_total;
  if (total !== undefined && total !== campos.length) {
    throw new Error(`el mapa declara ${total} campos y se encontraron ${campos.length}`);
  }
  return { campos, secciones };
}

const js = (v) => JSON.stringify(v);

function textoTs(campos, secciones) {
  const lineas = campos.map((c) => {
    const partes = [
      `key: ${js(c.key)}`,
      `label: ${js(c.label)}`,
      `tipo: ${js(c.tipo)}`,
      `multilinea: ${c.multilinea}`,
      `pdfId: ${js(c.pdfId)}`,
      `bbox: [${c.bbox.join(", ")}]`,
      `pagina: ${c.pagina}`,
      `seccion: ${js(c.seccion)}`,
    ];
    if (c.forma) partes.push(`forma: ${js(c.forma)}`);
    if (c.rol) partes.push(`rol: ${js(c.rol)}`);
    return `  { ${partes.join(", ")} },`;
  });
  const claves = campos.map((c) => `  | ${js(c.key)}`);
  const nombres = campos.map((c) => `  ${js(c.key)}: ${js(c.nombreAccesible)},`);
  const secs = secciones.map(([k, v]) => `  ${js(k)}: ${js(v)},`);
  return `// ${CABECERA}
// Fuente: packages/hoja/fuente/hoja-dnd-2024.map.json
import type { Campo } from "../tipos";

/** Clave de cada uno de los ${campos.length} campos de la hoja. */
export type ClaveCampo =
${claves.join("\n")};

/** Los ${campos.length} campos, en orden de página / sección / fila / celda. */
export const CAMPOS: readonly (Campo & { key: ClaveCampo })[] = [
${lineas.join("\n")}
];

export const CAMPOS_POR_CLAVE: Readonly<Record<ClaveCampo, Campo & { key: ClaveCampo }>> =
  Object.fromEntries(CAMPOS.map((c) => [c.key, c])) as Record<ClaveCampo, Campo & { key: ClaveCampo }>;

/** Nombre accesible único de cada campo (aria-label). En tablas: "Armas, fila 3, Daño y tipo". */
export const NOMBRE_ACCESIBLE: Readonly<Record<ClaveCampo, string>> = {
${nombres.join("\n")}
};

export interface InfoSeccion {
  titulo: string;
  pagina: 1 | 2;
  tabla?: true;
  columnas?: readonly string[];
  filas?: number;
}

/** Secciones del mapa, en orden. */
export const SECCIONES: Readonly<Record<string, InfoSeccion>> = {
${secs.join("\n")}
};
`;
}

function textoSchema(campos) {
  const valores = {};
  for (const c of campos) {
    valores[c.key] = {
      type: c.tipo === "casilla" ? "boolean" : "string",
      title: c.nombreAccesible,
    };
  }
  const schema = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://repo.local/hoja/hoja.schema.json",
    $comment: CABECERA,
    title: "Personaje D&D 2024 (hoja de personaje)",
    type: "object",
    required: ["version", "valores"],
    additionalProperties: false,
    properties: {
      version: { const: 1 },
      valores: { type: "object", additionalProperties: false, properties: valores },
    },
  };
  return `${JSON.stringify(schema, null, 2)}\n`;
}

const py = (v) => (v === null || v === undefined ? "None" : JSON.stringify(v));

function textoPy(campos, casillas) {
  const lineas = campos.map((c) => {
    const pdf = casillas[c.pdfId];
    if (!pdf) throw new Error(`el campo ${c.key} (${c.pdfId}) no existe en el PDF`);
    const ftEsperado = c.tipo === "casilla" ? "/Btn" : "/Tx";
    if (pdf.ft !== ftEsperado) {
      throw new Error(`el campo ${c.key} (${c.pdfId}) es ${pdf.ft} en el PDF, se esperaba ${ftEsperado}`);
    }
    if (c.tipo === "casilla" && !pdf.on) throw new Error(`la casilla ${c.pdfId} no tiene estado "on"`);
    return `    ${js(c.key)}: {"pdf_id": ${js(c.pdfId)}, "tipo": ${js(c.tipo)}, "on": ${py(c.tipo === "casilla" ? pdf.on : null)}},`;
  });
  const sobrantes = Object.keys(casillas).filter((id) => !campos.some((c) => c.pdfId === id));
  if (sobrantes.length) throw new Error(`campos del PDF sin mapear: ${sobrantes.join(", ")}`);
  return `# ${CABECERA}
"""Campos de la hoja de personaje D&D 2024 para volcar valores al PDF original.

\`on\` es el valor de una casilla activada (nombre del estado /AP /N distinto de /Off, sin la
barra; con pypdf se pasa como NameObject("/" + on)). En los campos de texto es None.
"""

from typing import Literal, TypedDict


class Campo(TypedDict):
    pdf_id: str
    tipo: Literal["texto", "casilla"]
    on: str | None


CAMPOS: dict[str, Campo] = {
${lineas.join("\n")}
}
`;
}

const textoPyInit = `# ${CABECERA}
from .campos import CAMPOS

__all__ = ["CAMPOS"]
`;

/**
 * Función pura: dado el mapa y los campos leídos del PDF, devuelve el contenido de cada
 * archivo generado, indexado por su ruta relativa a la raíz del monorepo.
 * @param {any} mapa contenido de hoja-dnd-2024.map.json
 * @param {Record<string, {ft: string, on: string | null}> | null} casillas salida de leer_casillas.py; null omite los .py
 */
export function generar(mapa, casillas) {
  const { campos, secciones } = aplanar(mapa);
  const salida = {
    [SALIDAS.ts]: textoTs(campos, secciones),
    [SALIDAS.schema]: textoSchema(campos),
  };
  if (casillas) {
    salida[SALIDAS.py] = textoPy(campos, casillas);
    salida[SALIDAS.pyInit] = textoPyInit;
  }
  return salida;
}

export function leerMapa(ruta = RUTA_MAPA) {
  return JSON.parse(readFileSync(ruta, "utf8"));
}

/** Lee los campos del PDF con pypdf. Lanza un error claro si no se puede. */
export function leerCasillas(rutaPdf = RUTA_PDF) {
  let salida;
  try {
    salida = execFileSync("python3", ["-I", RUTA_LECTOR, rutaPdf], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch (e) {
    const detalle = e.stderr?.toString().trim() || e.message;
    throw new Error(`No se pudieron leer las casillas del PDF (${rutaPdf}): ${detalle}`, { cause: e });
  }
  return JSON.parse(salida);
}

function principal() {
  const textos = generar(leerMapa(), leerCasillas());
  for (const [ruta, texto] of Object.entries(textos)) {
    const absoluta = join(RAIZ, ruta);
    mkdirSync(dirname(absoluta), { recursive: true });
    writeFileSync(absoluta, texto);
    console.log(`escrito ${ruta}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    principal();
  } catch (e) {
    console.error(`gen: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
