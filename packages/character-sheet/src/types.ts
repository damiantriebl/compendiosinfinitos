/** Tipos compartidos de la hoja. Contrato entre el codegen (`generated/`), la página (`page/`), las primitivas
 * (`primitives/`) y las secciones (`sections/`). */

/** [x, y, ancho, alto] en pt, origen arriba a la izquierda (igual que el mapa). */
export type Bbox = readonly [number, number, number, number];

export type Shape = "circle" | "diamond";

export interface Field {
  /** Clave semántica. En tablas: `<tabla>.<fila>.<celda>`, p. ej. `weapons_and_cantrips.3.damage_type`. */
  key: string;
  /** Rótulo legible del mapa, se usa como nombre accesible. */
  label: string;
  type: "text" | "checkbox";
  /** true si el campo es un área de varias líneas. */
  multiline: boolean;
  /** Id original del campo en el PDF. Va en `data-pdf-id`. */
  pdfId: string;
  bbox: Bbox;
  page: 1 | 2 | 3;
  /** `key` de la sección del mapa (p. ej. `ability_dex`). */
  section: string;
  /** Solo casillas. */
  shape?: Shape;
  /** Rol extra del mapa (p. ej. "círculo grande"). */
  role?: string;
}

/** Valores de la hoja: texto o casilla, por clave. */
export type FieldValue = string | boolean;
export type SheetValues = Record<string, FieldValue>;

/** Opción con un valor (lo que queda escrito en la hoja) distinto de lo que se lee en la lista: `M` / «Mediano». */
export interface FieldOption { value: string; label: string }

/**
 * Opciones por campo. En los combobox (clase, especie…) son sugerencias: se elige o se escribe otra cosa. En los
 * selectores cerrados (tamaño, alineamiento, atributo de lanzamiento) son lo único que se puede elegir.
 */
export type FieldOptions = Partial<Record<string, readonly (string | FieldOption)[]>>;
