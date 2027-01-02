import { Suspense } from "react"
import { AdminPanel } from "@/components/admin/admin-panel"

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <p className="font-console text-xs uppercase tracking-widest text-accent-cyan">
            Loading...
          </p>
        </main>
      }
    >
      <AdminPanel />
    </Suspense>
  )
}