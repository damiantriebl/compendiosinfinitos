// Tipos de scripts/gen.mjs para usarlo desde los tests.
export interface CampoPdf {
  ft: string;
  on: string | null;
}
export const RUTA_MAPA: string;
export const RUTA_PDF: string;
export const SALIDAS: { ts: string; schema: string; py: string; pyInit: string };
export function esMultilinea(pdfId: string, bbox: readonly number[]): boolean;
export function generar(mapa: unknown, casillas: Record<string, CampoPdf> | null): Record<string, string>;
export function leerMapa(ruta?: string): unknown;
export function leerCasillas(rutaPdf?: string): Record<string, CampoPdf>;
