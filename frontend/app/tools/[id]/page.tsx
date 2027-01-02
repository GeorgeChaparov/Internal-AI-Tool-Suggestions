import { Suspense } from "react"
import { ToolDetail } from "@/components/tools/tool-detail"
import { Loading } from "@/components/loading"

export default function ToolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense
      fallback={
        <Loading className="font-console text-xs uppercase tracking-[0.3em] text-muted-foreground" />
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