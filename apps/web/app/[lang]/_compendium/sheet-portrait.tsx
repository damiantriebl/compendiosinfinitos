"use client";

import { Dialog, DialogContent, DialogTitle } from "@repo/ui/components/dialog";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { PORTRAIT_SIZE } from "../../../lib/portraits";

export interface SheetPortraitLabels {
  /** «Ver en grande»: lo que hace el retrato de la hoja al tocarlo. */
  open: string;
  zoomIn: string;
  zoomOut: string;
  close: string;
}

interface SheetPortraitProps {
  /** `portraitUrl(...)` o `sharedPortraitUrl(...)`: rutas de este sitio, no archivos de `/public`. */
  src: string;
  alt: string;
  labels: SheetPortraitLabels;
  /** Lo que se imprime sobre el retrato (el nombre del sitio). En pantalla no se ve. */
  watermark: string;
  /** Recién dibujado: se trae a la vista una vez, porque la página 3 queda lejos del botón «Ilustrar». */
  reveal?: boolean;
  onRevealed?: () => void;
}

/**
 * El retrato del personaje dentro de la hoja: llena el recuadro de la historia completa (página 3) y, al tocarlo, se
 * abre en grande. En el visor, un clic acerca al doble sobre el punto tocado y otro vuelve a la lámina entera.
 *
 * `unoptimized`: la imagen la sirve un Route Handler que pide sesión (o el token del link), y el optimizador de Next
 * la pediría sin las cookies del visitante. La API ya la guarda en WebP y al tamaño final.
 */
export function SheetPortrait({ src, alt, labels, watermark, reveal = false, onRevealed }: SheetPortraitProps) {
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const thumb = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // Dónde se tocó la lámina, de 0 a 1: al acercar, ese punto queda en el centro.
  const focus = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    if (!reveal) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    thumb.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    onRevealed?.();
  }, [reveal, onRevealed]);

  // Antes de pintar: así la lámina no se ve un instante en la esquina y después salta.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el || !zoomed) return;
    el.scrollLeft = focus.current.x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = focus.current.y * el.scrollHeight - el.clientHeight / 2;
  }, [zoomed]);

  function toggleZoom(event: MouseEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    // Con el teclado no hay punto tocado (`detail` es 0): se acerca al centro.
    focus.current =
      event.detail === 0
        ? { x: 0.5, y: 0.5 }
        : { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    setZoomed((value) => !value);
  }

  return (
    <>
      <button ref={thumb} type="button" className="ci-sheet-portrait" onClick={() => setOpen(true)}>
        <Image src={src} alt={alt} width={PORTRAIT_SIZE.width} height={PORTRAIT_SIZE.height} unoptimized />
        <span className="sr-only">{labels.open}</span>
        {/* Marca de agua: solo al imprimir. */}
        <span aria-hidden="true" className="ci-sheet-portrait__watermark typed-label">
          {watermark}
        </span>
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setZoomed(false);
        }}
      >
        <DialogContent closeLabel={labels.close} className="w-auto max-w-none gap-0 overflow-hidden p-0">
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          <div ref={stage} className="ci-lightbox" data-zoomed={zoomed || undefined}>
            <button type="button" className="ci-lightbox__image" onClick={toggleZoom}>
              {/* El nombre ya lo dice el título del visor. */}
              <Image src={src} alt="" width={PORTRAIT_SIZE.width} height={PORTRAIT_SIZE.height} unoptimized />
              <span className="sr-only">{zoomed ? labels.zoomOut : labels.zoomIn}</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
