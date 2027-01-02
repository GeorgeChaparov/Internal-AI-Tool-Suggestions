import Link from "next/link"
import { Button } from "@/components/ui/button"
import { notFound } from "next/navigation"
import { ErrorLayout } from "@/components/error-layout"

export const instant = false

interface ErrorPageProps {
  params: Promise<{ code: string }>
}

export default async function GenericErrorPage({ params }: ErrorPageProps) {
  const { code } = await params

  const errorCodes: Record<string, { title: string; message: string; color: string }> = {
    "400": {
      title: "Bad request",
      message: "The server could not understand the request due to malformed syntax.",
      color: "text-accent-amber"
    },
    "504": {
      title: "Gateway timeout",
      message: "The server did not receive a timely response from the upstream server.",
      color: "text-accent-amber"
    }
  }

  const error = errorCodes[code]

  if (!error) {
    notFound()
  }

  return (
    <ErrorLayout
      code={code}
      label={`// ERROR ${code}`}
      title={error.title}
      message={error.message}
      glowClassName="bg-current opacity-20"
      glowOpacityClassName="opacity-25"
      codeClassName={error.color}
      labelClassName={error.color}
      footer={`Error Code: ${code}`}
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