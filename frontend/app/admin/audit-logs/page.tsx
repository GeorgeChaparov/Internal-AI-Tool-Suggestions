import { Suspense } from "react"
import { AuditLogList } from "@/components/admin/audit-log-list"

export default function AdminAuditLogsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          Loading...
        </main>
      }
    >
      <AuditLogList />
    </Suspense>
  )
}