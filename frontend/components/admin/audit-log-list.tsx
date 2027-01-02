"use client"

import { useMemo } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { AdminSubNav } from "@/components/admin/admin-sub-nav"
import { OwnerOnlyNotice } from "@/components/admin/owner-only-notice"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Loading } from "@/components/loading"
import { PaginationControls } from "@/components/pagination-controls"
import { useAuthGuard } from "@/hooks/use-auth-guard"
import { useFetchState } from "@/hooks/use-fetch-state"
import {
  apiAuditLogs,
  type AuditLogEntry,
  type Paginated,
} from "@/lib/api"

function shortSubjectType(subjectType: string | null): string {
  if (!subjectType) return ""
  const parts = subjectType.split("\\")
  return parts[parts.length - 1] ?? subjectType
}

function actionTone(action: string): { chip: string; edge: string } {
  if (/(delete|reject|failed|removed|disabled)/.test(action)) {
    return {
      chip: "border-destructive/30 bg-destructive/10 text-destructive",
      edge: "border-l-destructive/40",
    }
  }
  if (/(approv|confirm|creat|setup|enabled)/.test(action)) {
    return {
      chip: "border-accent-cyan/30 bg-accent-cyan/10 text-accent-cyan",
      edge: "border-l-accent-cyan/40",
    }
  }
  return {
    chip: "border-accent-amber/30 bg-accent-amber/15 text-accent-amber",
    edge: "border-l-accent-amber/40",
  }
}

export function AuditLogList() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const page = useMemo(() => {
    const value = Number(searchParams.get("page") ?? "1")
    return Number.isInteger(value) && value > 0 ? value : 1
  }, [searchParams])

  useAuthGuard()

  const {
    data: result,
    error,
    loading,
    reload,
  } = useFetchState<Paginated<AuditLogEntry>>({
    key: String(page),
    enabled: user?.role === "owner",
    errorMessage: "Could not load the audit log. Please try again.",
    fetcher: () => apiAuditLogs(page),
  })

  function updatePage(next: number) {
    const params = new URLSearchParams(searchParams.toString())
    if (next > 1) params.set("page", String(next))
    else params.delete("page")
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }

  if (authLoading || !user) {
    return <Loading />
  }

  if (user.role !== "owner") {
    return <OwnerOnlyNotice />
  }

  return (
    <main className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-12 right-0 size-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-32 -left-28 size-64 rounded-full bg-accent-cyan/10 blur-3xl"
      />

      <header className="relative mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
              {'// Activity ledger'}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Audit <span className="text-gradient">ledger</span>
            </h1>
            {result && (
              <p className="mt-1 font-console text-xs text-muted-foreground">
                {String(result.meta.total).padStart(3, "0")}{" "}
                {result.meta.total === 1 ? "entry" : "entries"} recorded
              </p>
            )}
          </div>
          <AdminSubNav activeHref="/admin/audit-logs" />
        </div>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="clip-chamfer-sm h-16 animate-pulse bg-muted" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : result && result.data.length > 0 ? (
        <>
          <div className="clip-chamfer-sm overflow-x-auto border bg-card/60">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Time</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">User</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Action</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Subject</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Changes</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">IP</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((entry) => {
                  const tone = actionTone(entry.action)
                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-l-2 align-top transition-colors last:border-b-0 hover:bg-accent-cyan/5 ${tone.edge}`}
                    >
                      <td className="px-3 py-2 font-console text-xs whitespace-nowrap">
                        {new Date(entry.created_at).toLocaleString()}
                      </td>
                      <td className="px-3 py-2">
                        {entry.user ? (
                          <span>
                            {entry.user.name}
                            <span className="block font-console text-[10px] text-muted-foreground">
                              {entry.user.email}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Guest</span>
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 font-console text-[10px] uppercase tracking-wider ${tone.chip}`}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-console text-xs whitespace-nowrap">
                        {entry.subject_type
                          ? `${shortSubjectType(entry.subject_type)} #${entry.subject_id}`
                          : ""}
                      </td>
                      <td className="max-w-64 px-3 py-2">
                        {entry.changes ? (
                          <code className="clip-chamfer-sm block truncate border bg-muted/60 px-1.5 py-0.5 font-console text-xs">
                            {JSON.stringify(entry.changes)}
                          </code>
                        ) : (
                          ""
                        )}
                      </td>
                      <td className="px-3 py-2 font-console text-xs whitespace-nowrap">
                        {entry.ip ?? ""}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {result.meta.last_page > 1 && (
            <PaginationControls
              page={page}
              lastPage={result.meta.last_page}
              onPageChange={updatePage}
            />
          )}
        </>
      ) : (
        <EmptyState
          label="// Ledger empty"
          message="No audit log entries."
        />
      )}
    </main>
  )
}