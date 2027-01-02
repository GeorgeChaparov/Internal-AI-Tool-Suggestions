import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ErrorLayout } from "@/components/error-layout"

export default function UnauthorizedPage() {
  return (
    <ErrorLayout
      code="401"
      label="// AUTHENTICATION REQUIRED"
      title="Not authenticated"
      message="You must be logged in to access this resource. Please authenticate to continue."
      glowClassName="bg-chart-2"
      glowOpacityClassName="opacity-20"
      codeClassName="text-gradient"
      labelClassName="text-chart-2"
      footer="Error Code: 401 • Unauthorized"
      actions={
        <>
          <Button asChild variant="default">
            <Link href="/login">Sign In</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Go Home</Link>
          </Button>
        </>
      }
    />
  )
}