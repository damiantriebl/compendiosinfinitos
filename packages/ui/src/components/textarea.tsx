import * as React from "react"
import { cn } from "@repo/ui/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full min-w-0 rounded-lg border border-sepia bg-papel/70 px-3 font-serif text-[17px] text-tinta transition-colors placeholder:text-tinta-suave/70 hover:bg-papel focus-visible:bg-papel disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive py-2 leading-snug",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
