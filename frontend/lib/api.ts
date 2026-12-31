export interface User {
  id: number
  name: string
  email: string
  role: string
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
  page?: number
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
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
    if (init.body !== undefined && !headers.has("Content-Type")) {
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
    } | null
    if (data && typeof data.message === "string") {
      message = data.message
    }
    throw new ApiError(response.status, message)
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
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const query = params.toString()
  return request<Paginated<Tool>>(`/tools${query ? `?${query}` : ""}`)
}

export async function apiTool(id: number): Promise<Tool> {
  const json = await request<{ data: Tool }>(`/tools/${id}`)
  return json.data
}