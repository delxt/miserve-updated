import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-3.5 py-2 text-base transition-[color,box-shadow,border-color] outline-none placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "file:mr-3 file:inline-flex file:h-7 file:rounded-md file:border-0 file:bg-brand-purple-soft file:px-2.5 file:text-xs file:font-medium file:text-brand-purple",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        "aria-invalid:border-destructive",
        type === "file" && "py-1.5",
        className
      )}
      {...props}
    />
  )
}

export { Input }
