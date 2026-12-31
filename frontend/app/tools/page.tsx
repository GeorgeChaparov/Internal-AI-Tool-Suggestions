import { Suspense } from "react"
import { ToolsBrowser } from "@/components/tools/tools-browser"

export default function ToolsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          Loading...
        </main>
      }
    >
      <ToolsBrowser />
    </Suspense>
  )
}