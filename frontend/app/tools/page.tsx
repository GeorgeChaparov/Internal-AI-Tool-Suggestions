import { Suspense } from "react"
import { ToolsBrowser } from "@/components/tools/tools-browser"

export default function ToolsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <header className="mb-6">
        <p className="font-console text-xs uppercase tracking-widest text-accent-cyan">
          {'// TOOL REGISTRY'}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          AI Tool <span className="text-gradient">Command Center</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Browse, filter, and discover approved AI tools across teams.
        </p>
        <div className="divider-angle mt-5" />
      </header>
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-16">
            <p className="font-console text-xs uppercase tracking-wider text-muted-foreground">
              Loading registry...
            </p>
          </div>
        }
      >
        <ToolsBrowser />
      </Suspense>
    </main>
  )
}