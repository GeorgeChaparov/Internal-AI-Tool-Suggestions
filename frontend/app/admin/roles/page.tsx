import { Suspense } from "react"
import { RolesPanel } from "@/components/admin/roles-panel"
import { Loading } from "@/components/loading"

export default function AdminRolesPage() {
  return (
    <Suspense
      fallback={
        <Loading className="font-console text-xs uppercase tracking-widest text-accent-cyan" />
      }
    >
      <RolesPanel />
    </Suspense>
  )
}