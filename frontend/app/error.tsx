"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ErrorLayout } from "@/components/error-layout"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <ErrorLayout
      code="500"
      label="// SYSTEM FAILURE DETECTED"
      title="Internal server error"
      message="A critical error has occurred in the system. Our technical team has been notified and is investigating the issue."
      glowClassName="bg-destructive"
      glowOpacityClassName="opacity-30"
      codeClassName="text-destructive"
      labelClassName="text-destructive"
      footer="Error Code: 500 • Internal Server Error"
      reference={
        error.digest ? (
          <p className="mb-6 font-mono text-[0.65rem] text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : undefined
      }
      actions={
        <>
          <Button variant="default" onClick={reset}>
            Try Again
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        </>
      }
    />
  )
}