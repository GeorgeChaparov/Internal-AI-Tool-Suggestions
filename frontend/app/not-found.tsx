import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ErrorLayout } from "@/components/error-layout"

export default function NotFound() {
  return (
    <ErrorLayout
      code="404"
      label="// SECTOR NOT FOUND"
      title="This route does not exist in the system"
      message="The requested resource could not be located. It may have been moved, deleted, or never existed in our registry."
      glowClassName="bg-accent-cyan"
      glowOpacityClassName="opacity-20"
      codeClassName="text-gradient"
      labelClassName="text-accent-cyan"
      footer="Error Code: 404 • Route Not Found"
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