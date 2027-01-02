"use client"

import { useCallback, useEffect, useId, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { PlusIcon, RadarIcon, XIcon } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { PaginationControls } from "@/components/pagination-controls"
import { ToolCard } from "@/components/tools/tool-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthGuard } from "@/hooks/use-auth-guard"
import { useFetchState } from "@/hooks/use-fetch-state"
import {
  apiCategories,
  apiRoles,
  apiTags,
  apiToolFilterOptions,
  apiTools,
  type NamedTerm,
  type Paginated,
  type Tool,
  type ToolFilterOptions,
} from "@/lib/api"
import { SELECT_CLASS_NAME } from "@/lib/constants"
import { formatRole } from "@/lib/roles"

interface ToolFilters {
  search: string
  role: string
  category: string
  tags: string[]
  sort: string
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
    sort: searchParams.get("sort") ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

function orderFacetOptions<T>(
  options: T[],
  isValid: (option: T) => boolean
): T[] {
  return [...options].sort(
    (a, b) => Number(!isValid(a)) - Number(!isValid(b))
  )
}

export function ToolsBrowser() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tagsLabelId = useId()

  const filters = useMemo(() => parseFilters(searchParams), [searchParams])
  const tagsKey = filters.tags.join(",")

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
      set("sort", next.sort)
      params.delete("tags[]")
      for (const tag of next.tags) params.append("tags[]", tag)
      if (next.page > 1) params.set("page", String(next.page))
      else params.delete("page")

      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    },
    [router, pathname, searchParams, filters]
  )

  useAuthGuard()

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

  const {
    data: result,
    error,
    loading,
    reload,
  } = useFetchState<Paginated<Tool>>({
    key: JSON.stringify([
      filters.search,
      filters.role,
      filters.category,
      filters.tags,
      filters.sort,
      filters.page,
    ]),
    errorMessage: "Could not load tools. Please try again.",
    fetcher: () =>
      apiTools({
        search: filters.search || undefined,
        role: filters.role || undefined,
        category: filters.category || undefined,
        tags: tagsKey ? tagsKey.split(",") : undefined,
        sort: filters.sort || undefined,
        page: filters.page,
      }),
  })

  const { data: facets } = useFetchState<ToolFilterOptions>({
    key: JSON.stringify([
      filters.search,
      filters.role,
      filters.category,
      filters.tags,
    ]),
    fetcher: () =>
      apiToolFilterOptions({
        search: filters.search || undefined,
        role: filters.role || undefined,
        category: filters.category || undefined,
        tags: tagsKey ? tagsKey.split(",") : undefined,
      }),
  })

  const anyFilterActive =
    filters.search !== "" ||
    filters.role !== "" ||
    filters.category !== "" ||
    filters.tags.length > 0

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

  const orderedTagOptions = useMemo(
    () =>
      anyFilterActive && facets
        ? orderFacetOptions(
            tagOptions,
            (tag) =>
              facets.tags.includes(tag.id) ||
              filters.tags.includes(String(tag.id))
          )
        : tagOptions,
    [tagOptions, facets, anyFilterActive, filters.tags]
  )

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

  const hasActiveFilters =
    filters.search !== "" ||
    filters.role !== "" ||
    filters.category !== "" ||
    filters.tags.length > 0 ||
    filters.sort !== ""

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

      <div className="clip-chamfer mb-6 grid gap-3 border bg-card/60 p-4 backdrop-blur sm:grid-cols-2 lg:grid-cols-5">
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
          <Label htmlFor="tool-category">Category</Label>
          <select
            id="tool-category"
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
          <Label htmlFor="tool-sort">Sort</Label>
          <select
            id="tool-sort"
            value={filters.sort}
            onChange={(event) => updateFilters({ sort: event.target.value })}
            className={SELECT_CLASS_NAME}
          >
            <option value="">Name</option>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        <div className="grid content-start gap-1.5">
          <Label id={tagsLabelId}>Tags</Label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={tagsLabelId}>
            {orderedTagOptions.map((tag) => {
              const active = filters.tags.includes(String(tag.id))
              const valid =
                !anyFilterActive ||
                !facets ||
                facets.tags.includes(tag.id) ||
                active
              return (
                <Button
                  key={tag.id}
                  type="button"
                  size="xs"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  disabled={!valid}
                  className={valid ? undefined : "cursor-not-allowed"}
                  onClick={() => toggleTag(String(tag.id))}
                >
                  #{tag.name}
                </Button>
              )
            })}
          </div>
        </div>
        {hasActiveFilters && (
          <div className="sm:col-span-2 lg:col-span-5">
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
            onClick={reload}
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
            <PaginationControls
              page={filters.page}
              lastPage={result.meta.last_page}
              onPageChange={(next) => updateFilters({ page: next })}
              labelClassName="font-console text-xs uppercase tracking-wider text-muted-foreground"
            />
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