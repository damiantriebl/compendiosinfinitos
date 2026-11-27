/** Utilidades solo para tests de primitivas. */
import type { ReactNode } from "react";
import { HojaProvider, useHoja } from "../estado";
import type { Campo, HojaValores } from "../tipos";

export const campoDePrueba = (parcial: Partial<Campo> = {}): Campo => ({
  key: "prueba",
  label: "Campo de prueba",
  tipo: "texto",
  multilinea: false,
  pdfId: "text_prueba",
  bbox: [10, 20, 100, 12],
  pagina: 1,
  seccion: "pruebas",
  ...parcial,
});

/** Vuelca el estado de la hoja en un `<pre>` para poder leerlo desde el test. */
function Espia() {
  const { valores } = useHoja();
  return <pre data-testid="estado">{JSON.stringify(valores)}</pre>;
}

export function ConHoja({ children, inicial }: { children: ReactNode; inicial?: HojaValores }) {
  return (
    <HojaProvider inicial={inicial}>
      {children}
      <Espia />
    </HojaProvider>
  );
}
