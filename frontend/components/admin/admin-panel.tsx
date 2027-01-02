"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { CheckIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { StatusBadge } from "@/components/tools/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  ApiError,
  apiAdminTools,
  apiApproveTool,
  apiCategories,
  apiRejectTool,
  apiRoles,
  type NamedTerm,
  type Paginated,
  type Tool,
} from "@/lib/api"
import { formatRole } from "@/lib/roles"

interface AdminFilters {
  status: string
  role: string
  category: string
  page: number
}

interface SearchParamsLike {
  get(key: string): string | null
  toString(): string
}

function parseFilters(searchParams: SearchParamsLike): AdminFilters {
  const page = Number(searchParams.get("page") ?? "1")
  return {
    status: searchParams.get("status") ?? "",
    role: searchParams.get("role") ?? "",
    category: searchParams.get("category") ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

const selectClassName =
  "h-8 w-full min-w-0 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

export function AdminPanel() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  const [response, setResponse] = useState<{
    key: string
    result?: Paginated<Tool>
    error?: string
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [roleOptions, setRoleOptions] = useState<NamedTerm[]>([])
  const [categoryOptions, setCategoryOptions] = useState<NamedTerm[]>([])

  const [rejectTarget, setRejectTarget] = useState<Tool | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejecting, setRejecting] = useState(false)
  const [approvingId, setApprovingId] = useState<number | null>(null)

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login")
    }
  }, [authLoading, user, router])

  useEffect(() => {
    let active = true
    Promise.all([apiRoles(), apiCategories()])
      .then(([roles, categories]) => {
        if (!active) return
        setRoleOptions(roles)
        setCategoryOptions(categories)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const requestKey = JSON.stringify([
    filters.status,
    filters.role,
    filters.category,
    filters.page,
    reloadKey,
  ])

  useEffect(() => {
    if (!user || user.role !== "owner") return
    let active = true
    apiAdminTools({
      status: filters.status || undefined,
      role: filters.role || undefined,
      category: filters.category || undefined,
      page: filters.page,
    })
      .then((data) => {
        if (active) setResponse({ key: requestKey, result: data })
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 401) return
        setResponse({
          key: requestKey,
          error: "Could not load tools. Please try again.",
        })
      })
    return () => {
      active = false
    }
  }, [requestKey, user, filters.status, filters.role, filters.category, filters.page])

  const updateFilters = useCallback(
    (patch: Partial<AdminFilters>) => {
      const params = new URLSearchParams(searchParams.toString())
      const next = { ...filters, ...patch }
      if (!("page" in patch)) next.page = 1

      const set = (key: string, value: string) => {
        if (value) params.set(key, value)
        else params.delete(key)
      }
      set("status", next.status)
      set("role", next.role)
      set("category", next.category)
      if (next.page > 1) params.set("page", String(next.page))
      else params.delete("page")

      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    },
    [router, pathname, searchParams, filters]
  )

  async function handleApprove(tool: Tool) {
    setApprovingId(tool.id)
    try {
      await apiApproveTool(tool.id)
      toast.success(`"${tool.name}" approved.`)
      setReloadKey((key) => key + 1)
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not approve the tool."
      )
    } finally {
      setApprovingId(null)
    }
  }

  function openReject(tool: Tool) {
    setRejectReason("")
    setRejectTarget(tool)
  }

  async function handleReject() {
    if (!rejectTarget || rejectReason.trim() === "") return
    setRejecting(true)
    try {
      await apiRejectTool(rejectTarget.id, rejectReason.trim())
      toast.success(`"${rejectTarget.name}" rejected.`)
      setRejectTarget(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not reject the tool."
      )
    } finally {
      setRejecting(false)
    }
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

  const hasActiveFilters =
    filters.status !== "" || filters.role !== "" || filters.category !== ""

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
              {'// Admin console'}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Tool <span className="text-gradient">review queue</span>
            </h1>
            {result && (
              <p className="mt-1 font-console text-xs text-muted-foreground">
                {String(result.meta.total).padStart(3, "0")}{" "}
                {result.meta.total === 1 ? "tool" : "tools"} indexed
              </p>
            )}
          </div>
          <nav className="flex items-center gap-1" aria-label="Admin sections">
            <Button asChild variant="ghost" size="sm">
              <Link
                href="/admin"
                aria-current="page"
                className="border-b-2 border-accent-cyan bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/15 hover:text-accent-cyan"
              >
                Tools
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/users" className="text-muted-foreground hover:text-foreground">
                Users
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/audit-logs" className="text-muted-foreground hover:text-foreground">
                Audit log
              </Link>
            </Button>
          </nav>
        </div>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      <div className="clip-chamfer-sm relative mb-6 grid gap-3 border bg-card/60 p-4 sm:grid-cols-3">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground sm:col-span-3">
          Filter matrix
        </p>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="admin-status">Status</Label>
          <select
            id="admin-status"
            value={filters.status}
            onChange={(event) => updateFilters({ status: event.target.value })}
            className={selectClassName}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="admin-role">Role</Label>
          <select
            id="admin-role"
            value={filters.role}
            onChange={(event) => updateFilters({ role: event.target.value })}
            className={selectClassName}
          >
            <option value="">All roles</option>
            {roleOptions.map((role) => (
              <option key={role.id} value={role.name}>
                {role.name.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="admin-category">Category</Label>
          <select
            id="admin-category"
            value={filters.category}
            onChange={(event) =>
              updateFilters({ category: event.target.value })
            }
            className={selectClassName}
          >
            <option value="">All categories</option>
            {categoryOptions.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        {hasActiveFilters && (
          <div className="sm:col-span-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.replace(pathname)}
              className="font-console text-[10px] uppercase tracking-wider text-accent-cyan hover:bg-accent-cyan/10 hover:text-accent-cyan"
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="clip-chamfer-sm h-20 animate-pulse bg-muted" />
          ))}
        </div>
      ) : error ? (
        <div className="clip-chamfer-sm border border-destructive/30 bg-destructive/5 p-8 text-center">
          <p className="font-console text-[10px] uppercase tracking-[0.3em] text-destructive">
            {'// Signal corrupted'}
          </p>
          <p className="mt-2 font-medium">{error}</p>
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
          <div className="grid gap-3">
            {result.data.map((tool) => (
              <Card
                key={tool.id}
                className="group/row relative transition-all duration-200 hover:border-accent-cyan/40 hover:glow-primary"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-0 z-10 w-0.5 bg-gradient-to-b from-primary via-accent-cyan to-transparent opacity-0 transition-opacity group-hover/row:opacity-70"
                />
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="grid min-w-0 gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-console text-[10px] uppercase tracking-wider text-muted-foreground/80">
                        UNIT-{String(tool.id).padStart(3, "0")}
                      </span>
                      <Link
                        href={`/tools/${tool.id}`}
                        className="font-medium hover:text-accent-cyan hover:underline"
                      >
                        {tool.name}
                      </Link>
                      <StatusBadge status={tool.status} />
                    </div>
                    <p className="font-console text-xs text-muted-foreground">
                      {tool.author ? `OPERATOR // ${tool.author.name}` : ""}
                      {tool.created_at
                        ? ` // ${new Date(tool.created_at).toLocaleDateString()}`
                        : ""}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {tool.categories.map((category) => (
                        <Badge key={category.id} variant="outline">
                          {category.name}
                        </Badge>
                      ))}
                      {tool.roles.map((role) => (
                        <Badge key={role.id} variant="secondary">
                          {formatRole(role.name)}
                        </Badge>
                      ))}
                    </div>
                    {tool.status === "rejected" && tool.rejection_reason && (
                      <p className="clip-chamfer-sm border border-destructive/30 bg-destructive/10 p-2 text-sm text-destructive">
                        Rejected: {tool.rejection_reason}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {tool.status !== "approved" && (
                      <Button
                        size="sm"
                        disabled={approvingId === tool.id}
                        onClick={() => void handleApprove(tool)}
                      >
                        <CheckIcon aria-hidden />
                        {approvingId === tool.id ? "Approving..." : "Approve"}
                      </Button>
                    )}
                    {tool.status !== "rejected" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openReject(tool)}
                      >
                        <XIcon aria-hidden />
                        Reject
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {result.meta.last_page > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={filters.page <= 1}
                onClick={() => updateFilters({ page: filters.page - 1 })}
              >
                Previous
              </Button>
              <span className="font-console text-xs text-muted-foreground">
                Page {result.meta.current_page} of {result.meta.last_page}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={filters.page >= result.meta.last_page}
                onClick={() => updateFilters({ page: filters.page + 1 })}
              >
                Next
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="clip-chamfer-sm border bg-card/60 p-8 text-center">
          <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
            {'// Scan complete'}
          </p>
          <p className="mt-2 font-medium">No tools found.</p>
          {hasActiveFilters && (
            <p className="mt-1 text-sm text-muted-foreground">
              Try changing or clearing the filters.
            </p>
          )}
        </div>
      )}

      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject tool</DialogTitle>
            <DialogDescription>
              {rejectTarget
                ? `Give a reason for rejecting "${rejectTarget.name}". The author will see it.`
                : "Give a reason for rejecting this tool. The author will see it."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="reject-reason">Reason</Label>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Why is this tool rejected?"
              maxLength={1000}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectTarget(null)}
              disabled={rejecting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleReject()}
              disabled={rejecting || rejectReason.trim() === ""}
            >
              {rejecting ? "Rejecting..." : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}