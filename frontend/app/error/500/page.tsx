import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ErrorLayout } from "@/components/error-layout"

export default function ServerErrorPage() {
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
      actions={
        <>
          <Button asChild variant="default">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Go Home</Link>
          </Button>
        </>
      }
    />
  )
}