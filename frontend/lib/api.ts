export interface User {
  id: number
  name: string
  email: string
  role: string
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