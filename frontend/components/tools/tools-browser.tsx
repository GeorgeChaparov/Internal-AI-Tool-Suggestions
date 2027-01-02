"use client"

import { useCallback, useEffect, useId, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { PlusIcon, RadarIcon, XIcon } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { ToolCard } from "@/components/tools/tool-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  ApiError,
  apiCategories,
  apiRoles,
  apiTags,
  apiTools,
  type NamedTerm,
  type Paginated,
  type Tool,
} from "@/lib/api"

interface ToolFilters {
  search: string
  role: string
  category: string
  tags: string[]
  page: number
}

interface SearchParamsLike {
  get(key: string): string | null
  getAll(key: string): string[]
  toString(): string
}

function parseFilters(searchParams: SearchParamsLike): ToolFilters {
  const page = Number(searchParams.get("page") ?? "1")
  return {
    search: searchParams.get("search") ?? "",
    role: searchParams.get("role") ?? "",
    category: searchParams.get("category") ?? "",
    tags: searchParams.getAll("tags[]"),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

const selectClassName =
  "h-8 w-full min-w-0 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

export function ToolsBrowser() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tagsLabelId = useId()

  const filters = useMemo(() => parseFilters(searchParams), [searchParams])
  const tagsKey = filters.tags.join(",")

  const [response, setResponse] = useState<{
    key: string
    result?: Paginated<Tool>
    error?: string
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [roleOptions, setRoleOptions] = useState<NamedTerm[]>([])
  const [categoryOptions, setCategoryOptions] = useState<NamedTerm[]>([])
  const [tagOptions, setTagOptions] = useState<NamedTerm[]>([])

  const [searchInput, setSearchInput] = useState(filters.search)
  const [prevSearch, setPrevSearch] = useState(filters.search)
  if (prevSearch !== filters.search) {
    setPrevSearch(filters.search)
    setSearchInput(filters.search)
  }

  const updateFilters = useCallback(
    (patch: Partial<ToolFilters>) => {
      const params = new URLSearchParams(searchParams.toString())
      const next = { ...filters, ...patch }
      if (!("page" in patch)) next.page = 1

      const set = (key: string, value: string) => {
        if (value) params.set(key, value)
        else params.delete(key)
      }
      set("search", next.search)
      set("role", next.role)
      set("category", next.category)
      params.delete("tags[]")
      for (const tag of next.tags) params.append("tags[]", tag)
      if (next.page > 1) params.set("page", String(next.page))
      else params.delete("page")

      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    },
    [router, pathname, searchParams, filters]
  )

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login")
    }
  }, [authLoading, user, router])

  useEffect(() => {
    let active = true
    Promise.all([apiRoles(), apiCategories(), apiTags()])
      .then(([roles, categories, tags]) => {
        if (!active) return
        setRoleOptions(roles)
        setCategoryOptions(categories)
        setTagOptions(tags)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const requestKey = JSON.stringify([
    filters.search,
    filters.role,
    filters.category,
    filters.tags,
    filters.page,
    reloadKey,
  ])

  useEffect(() => {
    let active = true
    apiTools({
      search: filters.search || undefined,
      role: filters.role || undefined,
      category: filters.category || undefined,
      tags: tagsKey ? tagsKey.split(",") : undefined,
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
  }, [
    requestKey,
    filters.search,
    filters.role,
    filters.category,
    tagsKey,
    filters.page,
  ])

  useEffect(() => {
    if (searchInput === filters.search) return
    const timer = setTimeout(() => updateFilters({ search: searchInput }), 400)
    return () => clearTimeout(timer)
  }, [searchInput, filters.search, updateFilters])

  function toggleTag(id: string) {
    updateFilters({
      tags: filters.tags.includes(id)
        ? filters.tags.filter((tag) => tag !== id)
        : [...filters.tags, id],
    })
  }

  function clearFilters() {
    router.replace(pathname)
  }

  if (authLoading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <p className="font-console text-xs uppercase tracking-wider text-muted-foreground">
          Initializing...
        </p>
      </div>
    )
  }

  const loading = response === null || response.key !== requestKey
  const result = !loading && response?.result ? response.result : null
  const error = !loading && response?.error ? response.error : null

  const hasActiveFilters =
    filters.search !== "" ||
    filters.role !== "" ||
    filters.category !== "" ||
    filters.tags.length > 0

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="clip-chamfer-sm flex size-8 items-center justify-center bg-primary/15 text-primary"
          >
            <RadarIcon className="size-4" />
          </span>
          {result && (
            <p className="font-console text-xs uppercase tracking-wider text-muted-foreground">
              {result.meta.total} {result.meta.total === 1 ? "tool" : "tools"}{" "}
              detected
            </p>
          )}
        </div>
        <Button asChild size="sm">
          <Link href="/tools/new">
            <PlusIcon aria-hidden />
            Add tool
          </Link>
        </Button>
      </div>

      <div className="clip-chamfer mb-6 grid gap-3 border bg-card/60 p-4 backdrop-blur sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid content-start gap-1.5">
          <Label htmlFor="tool-search">Search</Label>
          <div className="relative">
            <Input
              id="tool-search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name..."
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
          <Label htmlFor="tool-role">Role</Label>
          <select
            id="tool-role"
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
          <Label htmlFor="tool-category">Category</Label>
          <select
            id="tool-category"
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
        <div className="grid content-start gap-1.5">
          <Label id={tagsLabelId}>Tags</Label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={tagsLabelId}>
            {tagOptions.map((tag) => {
              const active = filters.tags.includes(String(tag.id))
              return (
                <Button
                  key={tag.id}
                  type="button"
                  size="xs"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() => toggleTag(String(tag.id))}
                >
                  #{tag.name}
                </Button>
              )
            })}
          </div>
        </div>
        {hasActiveFilters && (
          <div className="sm:col-span-2 lg:col-span-4">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="clip-chamfer-sm h-48 animate-pulse border border-border/60 bg-muted/60"
            />
          ))}
        </div>
      ) : error ? (
        <div className="clip-chamfer border border-destructive/30 bg-destructive/5 p-8 text-center backdrop-blur">
          <p className="font-console text-xs uppercase tracking-wider text-destructive">
            Signal lost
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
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
              <span className="font-console text-xs uppercase tracking-wider text-muted-foreground">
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
        <div className="clip-chamfer flex flex-col items-center border bg-card/60 p-10 text-center backdrop-blur">
          <span
            aria-hidden
            className="clip-chamfer-sm glow-primary mb-4 flex size-14 items-center justify-center bg-primary/15 text-primary"
          >
            <RadarIcon className="size-6" />
          </span>
          <p className="font-console text-xs uppercase tracking-widest text-accent-cyan">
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
    </div>
  )
}