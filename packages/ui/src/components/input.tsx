import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@repo/ui/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "min-h-11 w-full min-w-0 rounded-lg border border-sepia bg-paper/70 px-3 font-serif text-[17px] text-ink transition-colors placeholder:text-ink-soft/70 hover:bg-paper focus-visible:bg-paper disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive py-1",
        className
      )}
      {...props}
    />
  )
}

export { Input }
