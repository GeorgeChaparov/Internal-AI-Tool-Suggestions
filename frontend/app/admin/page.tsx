import { Suspense } from "react"
import { AdminPanel } from "@/components/admin/admin-panel"
import { Loading } from "@/components/loading"

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <Loading className="font-console text-xs uppercase tracking-widest text-accent-cyan" />
      }
    >
      <AdminPanel />
    </Suspense>
  )
}