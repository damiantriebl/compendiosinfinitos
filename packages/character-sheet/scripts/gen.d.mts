// Tipos de scripts/gen.mjs para usarlo desde los tests.
export interface PdfField {
  ft: string;
  on: string | null;
}
/** Contenido de `source/i18n/<idioma>.json`. */
export interface SheetTranslation {
  row: string;
  tables: Record<string, string>;
  sections: Record<string, string>;
  columns: Record<string, string[]>;
  cells: Record<string, Record<string, string>>;
  labels: Record<string, string>;
}
export const MAP_PATH: string;
export const PDF_PATH: string;
export const TRANSLATIONS_DIR: string;
export const TRANSLATED_LOCALES: readonly ("en" | "pt")[];
export const OUTPUTS: { ts: string; schema: string; py: string; pyInit: string };
export function isMultiline(pdfId: string, bbox: readonly number[]): boolean;
export function checkTranslations(map: unknown, translation: unknown): string[];
export function readTranslations(dir?: string): Record<"en" | "pt", SheetTranslation>;
export function generate(
  map: unknown,
  checkboxes: Record<string, PdfField> | null,
  translations?: Record<"en" | "pt", SheetTranslation>,
): Record<string, string>;
export function readMap(path?: string): unknown;
export function readCheckboxes(pdfPath?: string): Record<string, PdfField>;
