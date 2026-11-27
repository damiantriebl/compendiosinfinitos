/** Tipos compartidos de la hoja. Contrato entre codegen (T2), página (T3), primitivas (T4) y secciones (T5). */

/** [x, y, ancho, alto] en pt, origen arriba a la izquierda (igual que el mapa). */
export type Bbox = readonly [number, number, number, number];

export type Forma = "circulo" | "rombo";

export interface Campo {
  /** Clave semántica. En tablas: `<tabla>.<fila>.<celda>`, p. ej. `armas_y_trucos.3.dano_tipo`. */
  key: string;
  /** Rótulo legible del mapa, se usa como nombre accesible. */
  label: string;
  tipo: "texto" | "casilla";
  /** true si el campo es un área de varias líneas. */
  multilinea: boolean;
  /** Id original del campo en el PDF. Va en `data-pdf-id`. */
  pdfId: string;
  bbox: Bbox;
  pagina: 1 | 2;
  /** `key` de la sección del mapa (p. ej. `atributo_des`). */
  seccion: string;
  /** Solo casillas. */
  forma?: Forma;
  /** Rol extra del mapa (p. ej. "círculo grande"). */
  rol?: string;
}

/** Valores de la hoja: texto o casilla, por clave. */
export type ValorCampo = string | boolean;
export type HojaValores = Record<string, ValorCampo>;
