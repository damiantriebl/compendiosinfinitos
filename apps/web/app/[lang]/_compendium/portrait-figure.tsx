import Image from "next/image";
import { PORTRAIT_SIZE } from "../../../lib/portraits";

interface PortraitFigureProps {
  /** `portraitUrl(...)` o `sharedPortraitUrl(...)`: rutas de este sitio, no archivos de `/public`. */
  src: string;
  alt: string;
  /** Lo que se imprime sobre la lámina (el nombre del sitio). En pantalla no se ve. */
  watermark: string;
  /** Está arriba de todo en la página: se carga sin esperar. */
  preload?: boolean;
  className?: string;
}

/**
 * La lámina del retrato de un personaje. Va fuera de `.sheet`: la hoja es solo vectores y texto.
 *
 * `unoptimized`: la imagen la sirve un Route Handler que pide sesión (o el token del link), y el optimizador de Next
 * la pediría sin las cookies del visitante. Ya sale de Replicate en webp y al tamaño final.
 */
export function PortraitFigure({ src, alt, watermark, preload = false, className = "" }: PortraitFigureProps) {
  return (
    <figure className={`relative m-0 w-full max-w-[280px] break-inside-avoid border border-ink/15 bg-paper p-2 ${className}`}>
      <Image
        src={src}
        alt={alt}
        width={PORTRAIT_SIZE.width}
        height={PORTRAIT_SIZE.height}
        unoptimized
        preload={preload}
        className="block h-auto w-full"
      />
      {/* Marca de agua: solo al imprimir. */}
      <span aria-hidden="true" className="typed-label absolute right-4 bottom-4 hidden text-ink/60 print:block">
        {watermark}
      </span>
    </figure>
  );
}
