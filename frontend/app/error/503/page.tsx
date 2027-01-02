import Link from "next/link"
import { Button } from "@/components/ui/button"
import { RetryButton } from "@/components/retry-button"
import { ErrorLayout } from "@/components/error-layout"

export default function ServiceUnavailablePage() {
  return (
    <ErrorLayout
      code="503"
      label="// SYSTEM OFFLINE"
      title="Service temporarily unavailable"
      message="The system is currently undergoing maintenance or experiencing high load. Please try again shortly."
      glowClassName="bg-muted-foreground"
      glowOpacityClassName="opacity-20"
      codeClassName="text-muted-foreground"
      labelClassName="text-muted-foreground"
      footer="Error Code: 503 • Service Unavailable"
      actions={
        <>
          <Button asChild variant="default">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
          <RetryButton label="Check Again" />
        </>
      }
    />
  )
}