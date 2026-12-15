import { Label } from "@repo/ui/components/label";
import type { ReactNode } from "react";

/**
 * Piezas del editor de tarjetas (`card-editor.tsx`). La vista (`card-view.tsx`) es una carta con su propio marco y
 * de acá toma solo el rótulo de máquina.
 */

/** El rótulo de máquina: mono, en mayúsculas y espaciado, como `<Label>` pero sin campo. */
export const machineLabel = "typed-label text-[12px] leading-none text-ink-medium";

/** Una casilla de la grilla: rótulo de máquina arriba, el texto sobre la línea. */
export function Cell({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border border-sepia/60 bg-paper/60 px-3 pt-2.5 pb-2">
      {htmlFor ? (
        <Label htmlFor={htmlFor} className="text-[11px]">
          {label}
        </Label>
      ) : (
        <span className={machineLabel}>{label}</span>
      )}
      {children}
    </div>
  );
}
