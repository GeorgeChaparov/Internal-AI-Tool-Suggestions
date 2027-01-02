import { Suspense } from "react"
import { ToolDetail } from "@/components/tools/tool-detail"

export default function ToolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <p className="font-console text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Loading...
          </p>
        </main>
      }
    >
      <ToolDetailSection params={params} />
    </Suspense>
  )
}

async function ToolDetailSection({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ToolDetail id={id} />
}