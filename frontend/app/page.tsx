import { LoggedInPanel } from "@/components/logged-in-panel"

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-16 text-center">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold">AI Tools Hub</h1>
        <p className="max-w-md text-muted-foreground">
          Discover, share and recommend AI tools within your company.
        </p>
      </div>
      <LoggedInPanel />
    </main>
  )
}