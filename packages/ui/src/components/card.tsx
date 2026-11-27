import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

/**
 * Tarjeta del compendio. La superficie es una capa decorativa detrás del contenido:
 * - `rasgado`: hoja de papel con borde rasgado y sombra (requiere `<FiltrosPergamino />` en el layout).
 * - `aguada`: mancha de aguada con borde irregular (ídem).
 * - `lisa`: papel liso con filete, sin filtros.
 */
const cardVariants = cva("group/card relative isolate flex flex-col text-card-foreground [--card-spacing:--spacing(7)]", {
  variants: {
    superficie: {
      rasgado: "",
      aguada: "",
      lisa: "rounded-lg border border-sepia/50 bg-card",
    },
  },
  defaultVariants: { superficie: "rasgado" },
});

function Card({
  className,
  superficie = "rasgado",
  children,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return (
    <div data-slot="card" data-superficie={superficie} className={cn(cardVariants({ superficie }), className)} {...props}>
      {superficie !== "lisa" && (
        <div
          aria-hidden="true"
          data-slot="card-superficie"
          className={cn("-z-10", superficie === "rasgado" ? "superficie-rasgado" : "superficie-aguada")}
        />
      )}
      {children}
    </div>
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col items-start gap-3.5", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("display m-0 text-[32px] leading-[1.1]", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("m-0 text-[19px] leading-[1.4] text-pretty", className)} {...props} />;
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("flex flex-col items-start gap-4.5 p-(--card-spacing)", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("mt-auto flex flex-wrap items-center gap-3", className)} {...props} />;
}

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, cardVariants };
