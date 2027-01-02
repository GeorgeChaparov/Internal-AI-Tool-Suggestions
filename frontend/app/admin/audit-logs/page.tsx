import { Suspense } from "react"
import { AuditLogList } from "@/components/admin/audit-log-list"
import { Loading } from "@/components/loading"

export default function AdminAuditLogsPage() {
  return (
    <Suspense
      fallback={
        <Loading className="font-console text-xs uppercase tracking-widest text-accent-cyan" />
      }
    >
      <AuditLogList />
    </Suspense>
  )
}