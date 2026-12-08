import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

/**
 * Botones del compendio: Garamond, sin mayúsculas, tinta y sepia.
 * Para links usá `buttonVariants` sobre `<Link>` en vez de `<Button render>`: así siguen siendo links
 * (sin role="button") y se pueden renderizar en el servidor.
 */
const buttonVariantsBase = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent font-serif font-medium tracking-[0.03em] whitespace-nowrap no-underline transition-[color,background-color,border-color,translate] duration-150 select-none motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** Acción principal: tinta llena sobre crema. */
        default:
          "border-primary bg-primary font-semibold text-primary-foreground hover:border-ink hover:bg-ink hover:text-primary-foreground active:translate-y-px",
        /** Acción secundaria: papel translúcido con filete sepia. */
        outline: "border-sepia bg-paper/70 text-ink hover:bg-paper hover:text-ink active:translate-y-px",
        secondary: "border-sepia/40 bg-secondary text-secondary-foreground hover:bg-wash/70 hover:text-ink active:translate-y-px",
        ghost: "text-ink hover:bg-paper/70 hover:text-ink active:translate-y-px",
        destructive:
          "border-oxblood bg-oxblood text-cream hover:border-oxblood-hover hover:bg-oxblood-hover hover:text-cream active:translate-y-px",
        /** Link suelto: el texto del cuerpo en oxblood (acento) y subrayado. */
        link: "rounded-none border-0 tracking-normal text-oxblood underline hover:text-oxblood-hover",
        /**
         * Ítem de navegación: texto en tinta; se subraya en hover y en la página actual. El color de hover sale de
         * `--link-hover`, que la cabecera oscura cambia a crema (el oxblood no se lee sobre el marrón).
         */
        nav: "rounded-none border-0 tracking-normal text-ink hover:text-(--link-hover) hover:underline aria-[current=page]:text-(--link-hover) aria-[current=page]:underline",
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
      { variant: ["link", "nav"], size: ["default", "lg", "sm"], className: "px-0" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/** Clases de botón ya resueltas con `cn` (tailwind-merge), para usar sobre `<Link>` y `<a>`. */
function buttonVariants({ className, ...variants }: VariantProps<typeof buttonVariantsBase> & { className?: string } = {}) {
  return cn(buttonVariantsBase(variants), className);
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
          ? (state) => buttonVariants({ variant, size, className: className(state) })
          : buttonVariants({ variant, size, className })
      }
      {...props}
    />
  );
}

export { Button, buttonVariants };
