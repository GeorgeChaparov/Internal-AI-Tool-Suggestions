import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ErrorLayout } from "@/components/error-layout"

export default function ForbiddenPage() {
  return (
    <ErrorLayout
      code="403"
      label="// ACCESS DENIED"
      title="Insufficient permissions"
      message="You do not have the required clearance level to access this resource. Contact your administrator if you believe this is an error."
      glowClassName="bg-primary"
      glowOpacityClassName="opacity-20"
      codeClassName="text-gradient"
      labelClassName="text-primary"
      footer="Error Code: 403 • Forbidden"
      actions={
        <>
          <Button asChild variant="default">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/tools">Browse Tools</Link>
          </Button>
        </>
      }
    />
  )
}