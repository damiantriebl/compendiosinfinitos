// Tipos de scripts/gen.mjs para usarlo desde los tests.
export interface PdfField {
  ft: string;
  on: string | null;
}
export const MAP_PATH: string;
export const PDF_PATH: string;
export const OUTPUTS: { ts: string; schema: string; py: string; pyInit: string };
export function isMultiline(pdfId: string, bbox: readonly number[]): boolean;
export function generate(map: unknown, checkboxes: Record<string, PdfField> | null): Record<string, string>;
export function readMap(path?: string): unknown;
export function readCheckboxes(pdfPath?: string): Record<string, PdfField>;
