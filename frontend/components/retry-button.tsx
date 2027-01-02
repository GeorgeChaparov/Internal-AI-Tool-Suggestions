"use client"

import { Button } from "@/components/ui/button"

export function RetryButton({ label = "Retry Connection" }: { label?: string }) {
  return (
    <Button variant="outline" onClick={() => window.location.reload()}>
      {label}
    </Button>
  )
}