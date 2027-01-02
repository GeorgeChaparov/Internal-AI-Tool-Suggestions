"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { PencilIcon, PlusIcon, ShieldXIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { AdminSubNav } from "@/components/admin/admin-sub-nav"
import { OwnerOnlyNotice } from "@/components/admin/owner-only-notice"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Loading } from "@/components/loading"
import { PaginationControls } from "@/components/pagination-controls"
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
  apiAdminUsers,
  apiCreateUser,
  apiResetUser2fa,
  apiRoles,
  apiUpdateUser,
  type AdminUser,
  type NamedTerm,
  type Paginated,
} from "@/lib/api"
import { SELECT_CLASS_NAME } from "@/lib/constants"
import { formatRole } from "@/lib/roles"

interface UserFilters {
  search: string
  role: string
  page: number
}

interface SearchParamsLike {
  get(key: string): string | null
  toString(): string
}

function parseFilters(searchParams: SearchParamsLike): UserFilters {
  const page = Number(searchParams.get("page") ?? "1")
  return {
    search: searchParams.get("search") ?? "",
    role: searchParams.get("role") ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback
}

function fieldError(
  fields: Record<string, string[]>,
  key: string
): string | undefined {
  return fields[key]?.[0]
}

interface UserFormDialogProps {
  user: AdminUser | null
  roleOptions: NamedTerm[]
  onClose: () => void
  onSaved: () => void
}

function UserFormDialog({ user, roleOptions, onClose, onSaved }: UserFormDialogProps) {
  const isEdit = user !== null

  const [name, setName] = useState(user?.name ?? "")
  const [email, setEmail] = useState(user?.email ?? "")
  const [role, setRole] = useState(user?.role ?? "")
  const [password, setPassword] = useState("")
  const [isActive, setIsActive] = useState(user?.is_active ?? true)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  async function handleSubmit() {
    if (submitting) return
    setSubmitting(true)
    setFieldErrors({})
    try {
      if (isEdit && user) {
        await apiUpdateUser(user.id, {
          name: name.trim(),
          email: email.trim(),
          role,
          ...(password.trim() !== "" ? { password: password.trim() } : {}),
          is_active: isActive,
        })
        toast.success("User updated.")
      } else {
        await apiCreateUser({
          name: name.trim(),
          email: email.trim(),
          role,
          password,
        })
        toast.success("User created.")
      }
      onSaved()
      onClose()
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) setFieldErrors(err.fields)
        toast.error(err.message)
      } else {
        toast.error("Something went wrong. Please try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit =
    name.trim() !== "" &&
    email.trim() !== "" &&
    role !== "" &&
    (isEdit || password.trim() !== "")

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit user" : "Add user"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Update the details for "${user.name}". Leave the password empty to keep the current one.`
              : "Create a new account. The user can sign in with the email and password you set here."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="user-name">Name</Label>
            <Input
              id="user-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={fieldError(fieldErrors, "name") !== undefined}
            />
            {fieldError(fieldErrors, "name") && (
              <p className="text-sm text-destructive">
                {fieldError(fieldErrors, "name")}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="user-email">Email</Label>
            <Input
              id="user-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={fieldError(fieldErrors, "email") !== undefined}
            />
            {fieldError(fieldErrors, "email") && (
              <p className="text-sm text-destructive">
                {fieldError(fieldErrors, "email")}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="user-role">Role</Label>
            <select
              id="user-role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className={SELECT_CLASS_NAME}
              aria-invalid={fieldError(fieldErrors, "role") !== undefined}
            >
              <option value="">Select a role...</option>
              {roleOptions.map((option) => (
                <option key={option.id} value={option.name}>
                  {formatRole(option.name)}
                </option>
              ))}
            </select>
            {fieldError(fieldErrors, "role") && (
              <p className="text-sm text-destructive">
                {fieldError(fieldErrors, "role")}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="user-password">
              {isEdit ? "New password" : "Password"}
            </Label>
            <Input
              id="user-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isEdit ? "Unchanged" : "Minimum 8 characters"}
              aria-invalid={fieldError(fieldErrors, "password") !== undefined}
            />
            {fieldError(fieldErrors, "password") && (
              <p className="text-sm text-destructive">
                {fieldError(fieldErrors, "password")}
              </p>
            )}
          </div>
          {isEdit && (
            <div className="grid gap-1.5">
              <Label htmlFor="user-active">Status</Label>
              <select
                id="user-active"
                value={isActive ? "active" : "inactive"}
                onChange={(event) => setIsActive(event.target.value === "active")}
                className={SELECT_CLASS_NAME}
              >
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={submitting || !canSubmit}>
            {submitting ? "Saving..." : isEdit ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface ResetTwoFactorDialogProps {
  user: AdminUser
  onClose: () => void
  onReset: () => Promise<boolean>
}

function ResetTwoFactorDialog({ user, onClose, onReset }: ResetTwoFactorDialogProps) {
  const [resetting, setResetting] = useState(false)

  async function handleReset() {
    if (resetting) return
    setResetting(true)
    const ok = await onReset()
    setResetting(false)
    if (ok) onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !resetting) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset two-factor authentication</DialogTitle>
          <DialogDescription>
            Remove the 2FA setup for &quot;{user.name}&quot;. They will be able to sign in
            with their password only until they set 2FA up again.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={resetting}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => void handleReset()}
            disabled={resetting}
          >
            {resetting ? "Resetting..." : "Reset 2FA"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function UsersPanel() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  const [roleOptions, setRoleOptions] = useState<NamedTerm[]>([])

  const [searchInput, setSearchInput] = useState(filters.search)
  const [prevSearch, setPrevSearch] = useState(filters.search)
  if (prevSearch !== filters.search) {
    setPrevSearch(filters.search)
    setSearchInput(filters.search)
  }

  const [formDialog, setFormDialog] = useState<{ user: AdminUser | null } | null>(null)
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  useAuthGuard()

  useEffect(() => {
    let active = true
    apiRoles()
      .then((roles) => {
        if (active) setRoleOptions(roles)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const updateFilters = useCallback(
    (patch: Partial<UserFilters>) => {
      const params = new URLSearchParams(searchParams.toString())
      const next = { ...filters, ...patch }
      if (!("page" in patch)) next.page = 1

      const set = (key: string, value: string) => {
        if (value) params.set(key, value)
        else params.delete(key)
      }
      set("search", next.search)
      set("role", next.role)
      if (next.page > 1) params.set("page", String(next.page))
      else params.delete("page")

      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    },
    [router, pathname, searchParams, filters]
  )

  const {
    data: result,
    error,
    loading,
    reload,
  } = useFetchState<Paginated<AdminUser>>({
    key: JSON.stringify([filters.search, filters.role, filters.page]),
    enabled: user?.role === "owner",
    errorMessage: "Could not load users. Please try again.",
    fetcher: () =>
      apiAdminUsers({
        search: filters.search || undefined,
        role: filters.role || undefined,
        page: filters.page,
      }),
  })

  useEffect(() => {
    if (searchInput === filters.search) return
    const timer = setTimeout(() => updateFilters({ search: searchInput }), 400)
    return () => clearTimeout(timer)
  }, [searchInput, filters.search, updateFilters])

  async function handleToggleActive(target: AdminUser) {
    setTogglingId(target.id)
    try {
      await apiUpdateUser(target.id, { is_active: !target.is_active })
      toast.success(
        target.is_active ? `"${target.name}" deactivated.` : `"${target.name}" reactivated.`
      )
      reload()
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the user."))
    } finally {
      setTogglingId(null)
    }
  }

  async function handleReset2fa(target: AdminUser): Promise<boolean> {
    try {
      await apiResetUser2fa(target.id)
      toast.success(`2FA reset for "${target.name}".`)
      reload()
      return true
    } catch (err) {
      toast.error(errorMessage(err, "Could not reset 2FA."))
      return false
    }
  }

  if (authLoading || !user) {
    return <Loading />
  }

  if (user.role !== "owner") {
    return <OwnerOnlyNotice />
  }

  const hasActiveFilters = filters.search !== "" || filters.role !== ""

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
              {'// Operator registry'}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Operator <span className="text-gradient">registry</span>
            </h1>
            {result && (
              <p className="mt-1 font-console text-xs text-muted-foreground">
                {String(result.meta.total).padStart(3, "0")}{" "}
                {result.meta.total === 1 ? "user" : "users"} on record
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AdminSubNav activeHref="/admin/users" />
            <Button size="sm" onClick={() => setFormDialog({ user: null })}>
              <PlusIcon aria-hidden />
              Add user
            </Button>
          </div>
        </div>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      <div className="clip-chamfer-sm relative mb-6 grid gap-3 border bg-card/60 p-4 sm:grid-cols-2">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground sm:col-span-2">
          Query matrix
        </p>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="user-search">Search</Label>
          <div className="relative">
            <Input
              id="user-search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name or email..."
              className="pr-8"
            />
            {searchInput !== "" && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden />
              </button>
            )}
          </div>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="user-role-filter">Role</Label>
          <select
            id="user-role-filter"
            value={filters.role}
            onChange={(event) => updateFilters({ role: event.target.value })}
            className={SELECT_CLASS_NAME}
          >
            <option value="">All roles</option>
            {roleOptions.map((option) => (
              <option key={option.id} value={option.name}>
                {formatRole(option.name)}
              </option>
            ))}
          </select>
        </div>
        {hasActiveFilters && (
          <div className="sm:col-span-2">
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
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Name</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Email</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Role</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">2FA</th>
                  <th className="px-3 py-2 font-console text-xs font-normal uppercase tracking-wider text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((member) => (
                  <tr
                    key={member.id}
                    className="border-b border-l-2 border-l-primary/30 align-top transition-colors last:border-b-0 hover:bg-accent-cyan/5 hover:border-l-accent-cyan/60"
                  >
                    <td className="px-3 py-2 font-medium whitespace-nowrap">
                      {member.name}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{member.email}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge variant="secondary">{formatRole(member.role)}</Badge>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge variant={member.is_active ? "outline" : "destructive"}>
                        {member.is_active ? "Active" : "Deactivated"}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 font-console text-xs whitespace-nowrap">
                      {member.two_factor_method ? formatRole(member.two_factor_method) : "None"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setFormDialog({ user: member })}
                        >
                          <PencilIcon aria-hidden />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={togglingId === member.id}
                          onClick={() => void handleToggleActive(member)}
                        >
                          {togglingId === member.id
                            ? "Saving..."
                            : member.is_active
                              ? "Deactivate"
                              : "Reactivate"}
                        </Button>
                        {member.two_factor_method && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setResetTarget(member)}
                          >
                            <ShieldXIcon aria-hidden />
                            Reset 2FA
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
          message="No users found."
          hint={hasActiveFilters ? "Try changing or clearing the filters." : undefined}
        />
      )}

      {formDialog && (
        <UserFormDialog
          user={formDialog.user}
          roleOptions={roleOptions}
          onClose={() => setFormDialog(null)}
          onSaved={() => reload()}
        />
      )}

      {resetTarget && (
        <ResetTwoFactorDialog
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onReset={() => handleReset2fa(resetTarget)}
        />
      )}
    </main>
  )
}