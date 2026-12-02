import { Caveat } from "next/font/google";

/**
 * Letra manuscrita para las notas sueltas del generador. Se carga solo en /personajes y se aplica con
 * `className` (no con variable en <html>): el drawer se monta en un portal fuera del layout.
 */
export const handwriting = Caveat({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "700"],
});
