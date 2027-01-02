import Link from "next/link"
import { Button } from "@/components/ui/button"
import { RetryButton } from "@/components/retry-button"
import { ErrorLayout } from "@/components/error-layout"

export default function BadGatewayPage() {
  return (
    <ErrorLayout
      code="502"
      label="// GATEWAY ERROR"
      title="Bad gateway response"
      message="The server received an invalid response from the upstream service. Please try again in a moment."
      glowClassName="bg-accent-amber"
      glowOpacityClassName="opacity-25"
      codeClassName="text-accent-amber"
      labelClassName="text-accent-amber"
      footer="Error Code: 502 • Bad Gateway"
      actions={
        <>
          <Button asChild variant="default">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
          <RetryButton label="Retry Connection" />
        </>
      }
    />
  )
}