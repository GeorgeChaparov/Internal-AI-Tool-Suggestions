import { Suspense } from "react"
import { UsersPanel } from "@/components/admin/users-panel"
import { Loading } from "@/components/loading"

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <Loading className="font-console text-xs uppercase tracking-widest text-accent-cyan" />
      }
    >
      <UsersPanel />
    </Suspense>
  )
}