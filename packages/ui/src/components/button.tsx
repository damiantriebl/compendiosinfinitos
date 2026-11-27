import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

/**
 * Botones del compendio: Garamond, sin mayúsculas, tinta y sepia.
 * Para links usá `buttonVariants` sobre `<Link>` en vez de `<Button render>`: así siguen siendo links
 * (sin role="button") y se pueden renderizar en el servidor.
 */
const buttonVariantsBase = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent font-serif font-medium tracking-[0.03em] whitespace-nowrap no-underline transition-colors select-none disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** Acción principal: tinta llena sobre crema. */
        default:
          "border-primary bg-primary font-semibold text-primary-foreground hover:border-tinta hover:bg-tinta hover:text-primary-foreground",
        /** Acción secundaria: papel translúcido con filete sepia. */
        outline: "border-sepia bg-papel/70 text-tinta hover:bg-papel hover:text-tinta",
        secondary: "border-sepia/40 bg-secondary text-secondary-foreground hover:bg-aguada/70 hover:text-tinta",
        ghost: "text-tinta hover:bg-papel/70 hover:text-tinta",
        destructive: "border-acento bg-acento text-crema hover:border-acento-hover hover:bg-acento-hover hover:text-crema",
        /** Link en rótulo: Courier en mayúsculas, color acento y subrayado. */
        link: "font-mono text-[12px] font-bold tracking-[0.16em] uppercase rounded-none border-0 text-acento underline underline-offset-4 hover:text-acento-hover",
        /** Ítem de navegación: rótulo en tinta; se subraya en hover y en la página actual. */
        nav: "font-mono text-[12px] font-bold tracking-[0.16em] uppercase rounded-none border-0 text-tinta underline-offset-5 hover:text-acento hover:underline aria-[current=page]:text-acento aria-[current=page]:underline",
      },
      size: {
        default: "min-h-11 px-5 text-[17px]",
        lg: "min-h-12 px-6 text-lg",
        sm: "min-h-9 px-3 text-base",
        /** Sin relleno lateral, para links y nav dentro de texto. Mantiene 44px de alto táctil. */
        inline: "min-h-11 px-0",
        icon: "size-11",
      },
    },
    compoundVariants: [
      { variant: ["link", "nav"], size: ["default", "lg", "sm"], className: "px-0 text-[12px]" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/** Clases de botón ya resueltas con `cn` (tailwind-merge), para usar sobre `<Link>` y `<a>`. */
function buttonVariants({ className, ...variantes }: VariantProps<typeof buttonVariantsBase> & { className?: string } = {}) {
  return cn(buttonVariantsBase(variantes), className);
}

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariantsBase>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={
        typeof className === "function"
          ? (estado) => buttonVariants({ variant, size, className: className(estado) })
          : buttonVariants({ variant, size, className })
      }
      {...props}
    />
  );
}

export { Button, buttonVariants };
