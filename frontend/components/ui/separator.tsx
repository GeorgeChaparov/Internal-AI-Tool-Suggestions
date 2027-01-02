"use client"

import * as React from "react"
import { cn } from "cn"
import { Separator as SeparatorPrimitive } from "radix-ui"

function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: React.ComponentProps<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      data-slot="separator"
      decorative={decorative}
      orientation={orientation}
      className={cn(
        "shrink-0 data-horizontal:h-px data-horizontal:w-full data-horizontal:bg-gradient-to-r data-horizontal:from-transparent data-horizontal:via-border data-horizontal:to-transparent data-vertical:w-px data-vertical:self-stretch data-vertical:bg-gradient-to-b data-vertical:from-transparent data-vertical:via-border data-vertical:to-transparent",
        className
      )}
      {...props}
    />
  )
}

export { Separator }
