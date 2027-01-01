"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import {
  ApiError,
  apiAuditLogs,
  type AuditLogEntry,
  type Paginated,
} from "@/lib/api"

function shortSubjectType(subjectType: string | null): string {
  if (!subjectType) return ""
  const parts = subjectType.split("\\")
  return parts[parts.length - 1] ?? subjectType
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

  const [response, setResponse] = useState<{
    key: string
    result?: Paginated<AuditLogEntry>
    error?: string
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login")
    }
  }, [authLoading, user, router])

  const requestKey = JSON.stringify([page, reloadKey])

  useEffect(() => {
    if (!user || user.role !== "owner") return
    let active = true
    apiAuditLogs(page)
      .then((data) => {
        if (active) setResponse({ key: requestKey, result: data })
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) return
        setResponse({
          key: requestKey,
          error: "Could not load the audit log. Please try again.",
        })
      })
    return () => {
      active = false
    }
  }, [requestKey, user, page])

  function updatePage(next: number) {
    const params = new URLSearchParams(searchParams.toString())
    if (next > 1) params.set("page", String(next))
    else params.delete("page")
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }

  if (authLoading || !user) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        Loading...
      </main>
    )
  }

  if (user.role !== "owner") {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-medium">This area is for the owner only.</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  const loading = response === null || response.key !== requestKey
  const result = !loading && response?.result ? response.result : null
  const error = !loading && response?.error ? response.error : null

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Audit log</h1>
          {result && (
            <p className="text-sm text-muted-foreground">
              {result.meta.total} {result.meta.total === 1 ? "entry" : "entries"}
            </p>
          )}
        </div>
        <nav className="flex items-center gap-1" aria-label="Admin sections">
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin">Tools</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/users">Users</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/audit-logs" aria-current="page">
              Audit log
            </Link>
          </Button>
        </nav>
      </div>

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
          <p className="font-medium">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </Button>
        </div>
      ) : result && result.data.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th className="px-3 py-2 font-medium">Time</th>
                  <th className="px-3 py-2 font-medium">User</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Subject</th>
                  <th className="px-3 py-2 font-medium">Changes</th>
                  <th className="px-3 py-2 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((entry) => (
                  <tr key={entry.id} className="border-b last:border-b-0 align-top">
                    <td className="px-3 py-2 whitespace-nowrap">
                      {new Date(entry.created_at).toLocaleString()}
                    </td>
                    <td className="px-3 py-2">
                      {entry.user ? (
                        <span>
                          {entry.user.name}
                          <span className="block text-xs text-muted-foreground">
                            {entry.user.email}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Guest</span>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{entry.action}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {entry.subject_type
                        ? `${shortSubjectType(entry.subject_type)} #${entry.subject_id}`
                        : ""}
                    </td>
                    <td className="max-w-64 px-3 py-2">
                      {entry.changes ? (
                        <code className="block truncate text-xs">
                          {JSON.stringify(entry.changes)}
                        </code>
                      ) : (
                        ""
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {entry.ip ?? ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.meta.last_page > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => updatePage(page - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {result.meta.current_page} of {result.meta.last_page}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= result.meta.last_page}
                onClick={() => updatePage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-xl border p-8 text-center">
          <p className="font-medium">No audit log entries.</p>
        </div>
      )}
    </main>
  )
}