"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { CheckIcon, Trash2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { AdminSubNav } from "@/components/admin/admin-sub-nav"
import { OwnerOnlyNotice } from "@/components/admin/owner-only-notice"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Loading } from "@/components/loading"
import { PaginationControls } from "@/components/pagination-controls"
import { NewBadge } from "@/components/tools/new-badge"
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
import { useAuthGuard } from "@/hooks/use-auth-guard"
import { useFetchState } from "@/hooks/use-fetch-state"
import {
  ApiError,
  apiAdminToolFilterOptions,
  apiAdminTools,
  apiApproveTool,
  apiCategories,
  apiDeleteTool,
  apiRejectTool,
  apiRoles,
  type AdminToolFilterOptions,
  type NamedTerm,
  type Paginated,
  type Tool,
} from "@/lib/api"
import { SELECT_CLASS_NAME } from "@/lib/constants"
import { formatRole } from "@/lib/roles"

interface AdminFilters {
  status: string
  role: string
  category: string
  sort: string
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
    sort: searchParams.get("sort") ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
]

function orderFacetOptions<T>(
  options: T[],
  isValid: (option: T) => boolean
): T[] {
  return [...options].sort(
    (a, b) => Number(!isValid(a)) - Number(!isValid(b))
  )
}

export function AdminPanel() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  const [roleOptions, setRoleOptions] = useState<NamedTerm[]>([])
  const [categoryOptions, setCategoryOptions] = useState<NamedTerm[]>([])

  const [rejectTarget, setRejectTarget] = useState<Tool | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejecting, setRejecting] = useState(false)
  const [approvingId, setApprovingId] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Tool | null>(null)
  const [deleting, setDeleting] = useState(false)

  useAuthGuard()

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

  const {
    data: result,
    error,
    loading,
    reload,
  } = useFetchState<Paginated<Tool>>({
    key: JSON.stringify([
      filters.status,
      filters.role,
      filters.category,
      filters.sort,
      filters.page,
    ]),
    enabled: user?.role === "owner",
    errorMessage: "Could not load tools. Please try again.",
    fetcher: () =>
      apiAdminTools({
        status: filters.status || undefined,
        role: filters.role || undefined,
        category: filters.category || undefined,
        sort: filters.sort || undefined,
        page: filters.page,
      }),
  })

  const { data: facets } = useFetchState<AdminToolFilterOptions>({
    key: JSON.stringify([
      filters.status,
      filters.role,
      filters.category,
    ]),
    enabled: user?.role === "owner",
    fetcher: () =>
      apiAdminToolFilterOptions({
        status: filters.status || undefined,
        role: filters.role || undefined,
        category: filters.category || undefined,
      }),
  })

  const anyFilterActive =
    filters.status !== "" || filters.role !== "" || filters.category !== ""

  const orderedStatusOptions = useMemo(
    () =>
      anyFilterActive && facets
        ? orderFacetOptions(
            STATUS_OPTIONS,
            (status) =>
              facets.statuses.includes(status.value) ||
              status.value === filters.status
          )
        : STATUS_OPTIONS,
    [facets, anyFilterActive, filters.status]
  )

  const orderedRoleOptions = useMemo(
    () =>
      anyFilterActive && facets
        ? orderFacetOptions(
            roleOptions,
            (role) =>
              facets.roles.includes(role.name) || role.name === filters.role
          )
        : roleOptions,
    [roleOptions, facets, anyFilterActive, filters.role]
  )

  const orderedCategoryOptions = useMemo(
    () =>
      anyFilterActive && facets
        ? orderFacetOptions(
            categoryOptions,
            (category) =>
              facets.categories.includes(category.id) ||
              String(category.id) === filters.category
          )
        : categoryOptions,
    [categoryOptions, facets, anyFilterActive, filters.category]
  )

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
      set("sort", next.sort)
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
      reload()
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
      reload()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not reject the tool."
      )
    } finally {
      setRejecting(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiDeleteTool(deleteTarget.id)
      toast.success(`"${deleteTarget.name}" deleted.`)
      setDeleteTarget(null)
      reload()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not delete the tool."
      )
    } finally {
      setDeleting(false)
    }
  }

  if (authLoading || !user) {
    return <Loading />
  }

  if (user.role !== "owner") {
    return <OwnerOnlyNotice />
  }

  const hasActiveFilters =
    filters.status !== "" ||
    filters.role !== "" ||
    filters.category !== "" ||
    filters.sort !== ""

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
          <AdminSubNav activeHref="/admin" />
        </div>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      <div className="clip-chamfer-sm relative mb-6 grid gap-3 border bg-card/60 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground sm:col-span-2 lg:col-span-4">
          Filter matrix
        </p>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="admin-status">Status</Label>
          <select
            id="admin-status"
            value={filters.status}
            onChange={(event) => updateFilters({ status: event.target.value })}
            className={SELECT_CLASS_NAME}
          >
            <option value="">All statuses</option>
            {orderedStatusOptions.map((status) => {
              const valid =
                !anyFilterActive ||
                !facets ||
                facets.statuses.includes(status.value) ||
                status.value === filters.status
              return (
                <option
                  key={status.value}
                  value={status.value}
                  disabled={!valid}
                  className={valid ? undefined : "text-muted-foreground"}
                >
                  {status.label}
                </option>
              )
            })}
          </select>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="admin-role">Role</Label>
          <select
            id="admin-role"
            value={filters.role}
            onChange={(event) => updateFilters({ role: event.target.value })}
            className={SELECT_CLASS_NAME}
          >
            <option value="">All roles</option>
            {orderedRoleOptions.map((role) => {
              const valid =
                !anyFilterActive ||
                !facets ||
                facets.roles.includes(role.name) ||
                role.name === filters.role
              return (
                <option
                  key={role.id}
                  value={role.name}
                  disabled={!valid}
                  className={valid ? undefined : "text-muted-foreground"}
                >
                  {formatRole(role.name)}
                </option>
              )
            })}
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
            className={SELECT_CLASS_NAME}
          >
            <option value="">All categories</option>
            {orderedCategoryOptions.map((category) => {
              const valid =
                !anyFilterActive ||
                !facets ||
                facets.categories.includes(category.id) ||
                String(category.id) === filters.category
              return (
                <option
                  key={category.id}
                  value={String(category.id)}
                  disabled={!valid}
                  className={valid ? undefined : "text-muted-foreground"}
                >
                  {category.name}
                </option>
              )
            })}
          </select>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="admin-sort">Sort</Label>
          <select
            id="admin-sort"
            value={filters.sort}
            onChange={(event) => updateFilters({ sort: event.target.value })}
            className={SELECT_CLASS_NAME}
          >
            <option value="">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        {hasActiveFilters && (
          <div className="sm:col-span-2 lg:col-span-4">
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
        <ErrorState message={error} onRetry={reload} />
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
                      <NewBadge createdAt={tool.created_at} />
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
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteTarget(tool)}
                    >
                      <Trash2Icon aria-hidden />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {result.meta.last_page > 1 && (
            <PaginationControls
              page={filters.page}
              lastPage={result.meta.last_page}
              onPageChange={(next) => updateFilters({ page: next })}
            />
          )}
        </>
      ) : (
        <EmptyState
          label="// Scan complete"
          message="No tools found."
          hint={hasActiveFilters ? "Try changing or clearing the filters." : undefined}
        />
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

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete tool</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `"${deleteTarget.name}" will be permanently deleted. This cannot be undone.`
                : "This tool will be permanently deleted. This cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}