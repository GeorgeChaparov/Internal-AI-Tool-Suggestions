export interface User {
  id: number
  name: string
  email: string
  role: string
  two_factor_method: string | null
  is_active: boolean
  created_at: string
}

export interface NamedTerm {
  id: number
  name: string
}

export interface ToolLink {
  id: number
  type: string
  url: string
  label: string | null
}

export interface ToolImage {
  id: number
  url: string
  original_name: string
  sort_order: number
  created_at: string
}

export type ToolStatus = "pending" | "approved" | "rejected"

export interface Tool {
  id: number
  name: string
  slug: string
  url: string
  docs_url: string | null
  docs_markdown: string | null
  description: string
  usage: string
  examples: string | null
  difficulty: string | null
  status: ToolStatus
  rejection_reason: string | null
  author: { id: number; name: string } | null
  categories: NamedTerm[]
  tags: NamedTerm[]
  roles: NamedTerm[]
  links: ToolLink[]
  images?: ToolImage[]
  created_at: string
}

export interface Paginated<T> {
  data: T[]
  links: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta: {
    current_page: number
    from: number | null
    to: number | null
    per_page: number
    last_page: number
    total: number
  }
}

export interface ToolQueryFilters {
  search?: string
  role?: string
  category?: string
  tags?: string[]
  sort?: string
  page?: number
}

export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string[]>
  readonly payload: Record<string, unknown> | null

  constructor(
    status: number,
    message: string,
    fields?: Record<string, string[]>,
    payload?: Record<string, unknown> | null
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fields = fields ?? {}
    this.payload = payload ?? null
  }
}

const unauthorizedHandlers = new Set<() => void>()

export function onUnauthorized(handler: () => void): () => void {
  unauthorizedHandlers.add(handler)
  return () => {
    unauthorizedHandlers.delete(handler)
  }
}

function xsrfToken(): string | undefined {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : undefined
}

async function ensureXsrfCookie(): Promise<void> {
  if (xsrfToken()) return
  await fetch("/sanctum/csrf-cookie", { credentials: "include" })
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase()
  const headers = new Headers(init.headers)
  headers.set("Accept", "application/json")

  if (method !== "GET" && method !== "HEAD") {
    await ensureXsrfCookie()
    const token = xsrfToken()
    if (token) headers.set("X-XSRF-TOKEN", token)
    if (
      init.body !== undefined &&
      !(init.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json")
    }
  }

  const response = await fetch(`/api${path}`, {
    credentials: "include",
    ...init,
    headers,
  })

  if (response.status === 401) {
    unauthorizedHandlers.forEach((handler) => handler())
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    const data = (await response.json().catch(() => null)) as {
      message?: unknown
      errors?: unknown
    } | null
    if (data && typeof data.message === "string") {
      message = data.message
    }
    const fields: Record<string, string[]> = {}
    if (data && typeof data.errors === "object" && data.errors !== null) {
      for (const [key, value] of Object.entries(data.errors)) {
        if (Array.isArray(value)) {
          fields[key] = value.filter(
            (item): item is string => typeof item === "string"
          )
        }
      }
    }
    throw new ApiError(
      response.status,
      message,
      fields,
      data as Record<string, unknown> | null
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export async function apiLogin(email: string, password: string): Promise<User> {
  const json = await request<{ data: User }>("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
  return json.data
}

export function apiLogout(): Promise<void> {
  return request<void>("/logout", { method: "POST" })
}

export async function apiMe(): Promise<User> {
  const json = await request<{ data: User }>("/user")
  return json.data
}

export async function apiRoles(): Promise<NamedTerm[]> {
  const json = await request<{ data: NamedTerm[] }>("/roles")
  return json.data
}

export async function apiCategories(): Promise<NamedTerm[]> {
  const json = await request<{ data: NamedTerm[] }>("/categories")
  return json.data
}

export async function apiTags(): Promise<NamedTerm[]> {
  const json = await request<{ data: NamedTerm[] }>("/tags")
  return json.data
}

export async function apiTools(
  filters: ToolQueryFilters = {}
): Promise<Paginated<Tool>> {
  const params = new URLSearchParams()
  if (filters.search) params.set("search", filters.search)
  if (filters.role) params.set("role", filters.role)
  if (filters.category) params.set("category", filters.category)
  for (const tag of filters.tags ?? []) params.append("tags[]", tag)
  if (filters.sort) params.set("sort", filters.sort)
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const query = params.toString()
  return request<Paginated<Tool>>(`/tools${query ? `?${query}` : ""}`)
}

export interface ToolFilterOptions {
  roles: string[]
  categories: number[]
  tags: number[]
}

export async function apiToolFilterOptions(
  filters: { search?: string; role?: string; category?: string; tags?: string[] }
): Promise<ToolFilterOptions> {
  const params = new URLSearchParams()
  if (filters.search) params.set("search", filters.search)
  if (filters.role) params.set("role", filters.role)
  if (filters.category) params.set("category", filters.category)
  for (const tag of filters.tags ?? []) params.append("tags[]", tag)
  const query = params.toString()
  const json = await request<{ data: ToolFilterOptions }>(
    `/tools/filter-options${query ? `?${query}` : ""}`
  )
  return json.data
}

export async function apiTool(id: number): Promise<Tool> {
  const json = await request<{ data: Tool }>(`/tools/${id}`)
  return json.data
}

export interface ToolLinkInput {
  type: string
  url: string
  label?: string | null
}

export interface ToolPayload {
  name: string
  url: string
  docs_url?: string | null
  docs_markdown?: string | null
  description: string
  usage: string
  examples?: string | null
  difficulty?: string | null
  categories: number[]
  roles: number[]
  tags?: number[]
  links?: ToolLinkInput[]
}

export async function apiCreateTool(payload: ToolPayload): Promise<Tool> {
  const json = await request<{ data: Tool }>("/tools", {
    method: "POST",
    body: JSON.stringify(payload),
  })
  return json.data
}

export async function apiUpdateTool(
  id: number,
  payload: ToolPayload
): Promise<Tool> {
  const json = await request<{ data: Tool }>(`/tools/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  })
  return json.data
}

export function apiDeleteTool(id: number): Promise<void> {
  return request<void>(`/tools/${id}`, { method: "DELETE" })
}

export async function apiCreateCategory(name: string): Promise<NamedTerm> {
  const json = await request<{ data: NamedTerm }>("/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  })
  return json.data
}

export async function apiCreateTag(name: string): Promise<NamedTerm> {
  const json = await request<{ data: NamedTerm }>("/tags", {
    method: "POST",
    body: JSON.stringify({ name }),
  })
  return json.data
}

export async function apiCreateRole(name: string): Promise<NamedTerm> {
  const json = await request<{ data: NamedTerm }>("/roles", {
    method: "POST",
    body: JSON.stringify({ name }),
  })
  return json.data
}

export function apiDeleteRole(id: number): Promise<void> {
  return request<void>(`/roles/${id}`, { method: "DELETE" })
}

export async function apiUploadToolImage(
  toolId: number,
  file: File
): Promise<ToolImage> {
  const body = new FormData()
  body.append("image", file)
  const json = await request<{ data: ToolImage }>(`/tools/${toolId}/images`, {
    method: "POST",
    body,
  })
  return json.data
}

export function apiDeleteToolImage(toolId: number, imageId: number): Promise<void> {
  return request<void>(`/tools/${toolId}/images/${imageId}`, {
    method: "DELETE",
  })
}

export interface ToolCounts {
  pending: number
  approved: number
  rejected: number
  total: number
}

export async function apiDashboard(): Promise<ToolCounts> {
  const json = await request<{ data: ToolCounts }>("/dashboard")
  return json.data
}

export interface AdminToolFilters {
  search?: string
  role?: string
  category?: string
  status?: string
  sort?: string
  page?: number
}

export async function apiAdminTools(
  filters: AdminToolFilters = {}
): Promise<Paginated<Tool>> {
  const params = new URLSearchParams()
  if (filters.search) params.set("search", filters.search)
  if (filters.role) params.set("role", filters.role)
  if (filters.category) params.set("category", filters.category)
  if (filters.status) params.set("status", filters.status)
  if (filters.sort) params.set("sort", filters.sort)
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const query = params.toString()
  return request<Paginated<Tool>>(`/admin/tools${query ? `?${query}` : ""}`)
}

export interface AdminToolFilterOptions {
  statuses: string[]
  roles: string[]
  categories: number[]
}

export async function apiAdminToolFilterOptions(
  filters: { search?: string; role?: string; category?: string; status?: string }
): Promise<AdminToolFilterOptions> {
  const params = new URLSearchParams()
  if (filters.search) params.set("search", filters.search)
  if (filters.role) params.set("role", filters.role)
  if (filters.category) params.set("category", filters.category)
  if (filters.status) params.set("status", filters.status)
  const query = params.toString()
  const json = await request<{ data: AdminToolFilterOptions }>(
    `/admin/tools/filter-options${query ? `?${query}` : ""}`
  )
  return json.data
}

export async function apiApproveTool(id: number): Promise<Tool> {
  const json = await request<{ data: Tool }>(`/admin/tools/${id}/approve`, {
    method: "POST",
  })
  return json.data
}

export async function apiRejectTool(id: number, reason: string): Promise<Tool> {
  const json = await request<{ data: Tool }>(`/admin/tools/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  })
  return json.data
}

export interface AuditLogEntry {
  id: number
  action: string
  subject_type: string | null
  subject_id: number | null
  changes: Record<string, unknown> | null
  ip: string | null
  created_at: string
  user: { id: number; name: string; email: string } | null
}

export async function apiAuditLogs(
  page?: number
): Promise<Paginated<AuditLogEntry>> {
  const query = page && page > 1 ? `?page=${page}` : ""
  return request<Paginated<AuditLogEntry>>(`/admin/audit-logs${query}`)
}

export type AdminUser = User

export interface AdminUserFilters {
  search?: string
  role?: string
  page?: number
}

export async function apiAdminUsers(
  filters: AdminUserFilters = {}
): Promise<Paginated<AdminUser>> {
  const params = new URLSearchParams()
  if (filters.search) params.set("search", filters.search)
  if (filters.role) params.set("role", filters.role)
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const query = params.toString()
  return request<Paginated<AdminUser>>(`/admin/users${query ? `?${query}` : ""}`)
}

export interface CreateUserPayload {
  name: string
  email: string
  role: string
  password: string
}

export async function apiCreateUser(payload: CreateUserPayload): Promise<AdminUser> {
  const json = await request<{ data: AdminUser }>("/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  })
  return json.data
}

export interface UpdateUserPayload {
  name?: string
  email?: string
  role?: string
  password?: string
  is_active?: boolean
}

export async function apiUpdateUser(
  id: number,
  payload: UpdateUserPayload
): Promise<AdminUser> {
  const json = await request<{ data: AdminUser }>(`/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  })
  return json.data
}

export async function apiResetUser2fa(id: number): Promise<{ message: string }> {
  return request<{ message: string }>(`/admin/users/${id}/reset-2fa`, {
    method: "POST",
  })
}

export type TwoFactorMethod = "email" | "totp"

export interface TwoFactorSetupResult {
  message?: string
  secret?: string
  otpauth_url?: string
}

export async function api2faSetup(
  method: TwoFactorMethod,
  password?: string
): Promise<TwoFactorSetupResult> {
  const json = await request<{ data: TwoFactorSetupResult }>(
    `/2fa/setup/${method}`,
    {
      method: "POST",
      body: JSON.stringify(password ? { password } : {}),
    }
  )
  return json.data
}

export interface TwoFactorConfirmResult {
  message?: string
  recovery_codes?: string[]
}

export async function api2faConfirm(
  code: string
): Promise<TwoFactorConfirmResult> {
  const json = await request<{ data: TwoFactorConfirmResult }>("/2fa/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  })
  return json.data
}

export async function api2faVerify(code: string): Promise<User> {
  const json = await request<{ data: User }>("/2fa/verify", {
    method: "POST",
    body: JSON.stringify({ code }),
  })
  return json.data
}

export async function api2faResend(): Promise<{ message: string }> {
  const json = await request<{ data: { message: string } }>("/2fa/resend", {
    method: "POST",
  })
  return json.data
}

export function api2faDisable(password: string): Promise<void> {
  return request<void>("/2fa", {
    method: "DELETE",
    body: JSON.stringify({ password }),
  })
}

export async function apiProfileTools(): Promise<Tool[]> {
  const json = await request<{ data: Tool[] }>("/profile/tools")
  return json.data
}