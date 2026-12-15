"use client";

import { Button } from "@repo/ui/components/button";
import { FileDown } from "lucide-react";
import type { ReactNode } from "react";

/** Caracteres que los sistemas de archivos no aceptan en un nombre. */
const UNSAFE_FILENAME = /[\\/:*?"<>|]+/g;

/**
 * «Exportar PDF»: abre el diálogo de impresión del navegador («Guardar como PDF»). El CSS de impresión deja solo la
 * hoja, con una página por hoja: 2, o 3 si el personaje tiene la de historia y tesoro (o retrato). Mientras dura el
 * diálogo, el título del documento es el nombre del personaje, así el archivo se llama así por defecto.
 */
export function ExportPdfButton({
  name,
  disabled,
  children,
}: {
  /** El nombre del personaje, o una función que lo lee al tocar el botón (la hoja editable cambia sin re-render). */
  name?: string | null | (() => string | null | undefined);
  disabled?: boolean;
  children: ReactNode;
}) {
  const exportPdf = () => {
    const previous = document.title;
    const filename = (typeof name === "function" ? name() : name)?.replace(UNSAFE_FILENAME, " ").trim();
    if (filename) document.title = filename;
    // `print()` bloquea en Chrome y Firefox, pero no en todos los navegadores: el título se restaura en `afterprint`.
    window.addEventListener("afterprint", () => (document.title = previous), { once: true });
    window.print();
  };

  return (
    <Button variant="outline" onClick={exportPdf} disabled={disabled}>
      <FileDown aria-hidden="true" />
      {children}
    </Button>
  );
}
