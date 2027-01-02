"use client"

import { useState } from "react"
import { PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { AdminSubNav } from "@/components/admin/admin-sub-nav"
import { OwnerOnlyNotice } from "@/components/admin/owner-only-notice"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Loading } from "@/components/loading"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthGuard } from "@/hooks/use-auth-guard"
import { useFetchState } from "@/hooks/use-fetch-state"
import {
  ApiError,
  apiCreateRole,
  apiDeleteRole,
  apiRoles,
  type NamedTerm,
} from "@/lib/api"
import { formatRole } from "@/lib/roles"

export function RolesPanel() {
  const { user, loading: authLoading } = useAuth()

  const [nameInput, setNameInput] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<NamedTerm | null>(null)
  const [deleting, setDeleting] = useState(false)

  useAuthGuard()

  const {
    data: roles,
    error,
    loading,
    reload,
  } = useFetchState<NamedTerm[]>({
    key: "roles",
    enabled: user?.role === "owner",
    errorMessage: "Could not load roles. Please try again.",
    fetcher: () => apiRoles(),
  })

  async function handleCreate() {
    if (submitting) return
    setSubmitting(true)
    try {
      await apiCreateRole(nameInput.trim())
      toast.success(`Role "${nameInput.trim()}" created.`)
      setNameInput("")
      reload()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not create the role."
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiDeleteRole(deleteTarget.id)
      toast.success(`"${deleteTarget.name}" deleted.`)
      setDeleteTarget(null)
      reload()
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not delete the role."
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
              Role <span className="text-gradient">directory</span>
            </h1>
            {roles && (
              <p className="mt-1 font-console text-xs text-muted-foreground">
                {String(roles.length).padStart(3, "0")}{" "}
                {roles.length === 1 ? "role" : "roles"} on record
              </p>
            )}
          </div>
          <AdminSubNav activeHref="/admin/roles" />
        </div>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      <div className="clip-chamfer-sm relative mb-6 flex flex-wrap items-end gap-3 border bg-card/60 p-4">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground w-full">
          New role
        </p>
        <div className="grid gap-1.5 grow max-w-sm">
          <Label htmlFor="new-role-name">Name</Label>
          <Input
            id="new-role-name"
            value={nameInput}
            onChange={(event) => setNameInput(event.target.value)}
            placeholder="e.g. security"
          />
        </div>
        <Button
          onClick={() => void handleCreate()}
          disabled={submitting || nameInput.trim() === ""}
        >
          <PlusIcon aria-hidden />
          {submitting ? "Adding..." : "Add role"}
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="clip-chamfer-sm h-14 animate-pulse bg-muted" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : roles && roles.length > 0 ? (
        <div className="grid gap-3">
          {roles.map((role) => (
            <div
              key={role.id}
              className="clip-chamfer-sm flex flex-wrap items-center justify-between gap-3 border bg-card/60 p-4 transition-colors hover:border-accent-cyan/40"
            >
              <div className="flex items-center gap-2">
                <span className="font-console text-[10px] uppercase tracking-wider text-muted-foreground/80">
                  ROLE-{String(role.id).padStart(3, "0")}
                </span>
                <Badge variant="secondary">{formatRole(role.name)}</Badge>
              </div>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setDeleteTarget(role)}
              >
                <Trash2Icon aria-hidden />
                Delete
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          label="// Scan complete"
          message="No roles found."
        />
      )}

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete role</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `"${deleteTarget.name}" will be permanently deleted. This cannot be undone.`
                : "This role will be permanently deleted. This cannot be undone."}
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