"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeftIcon, ExternalLinkIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { StatusBadge } from "@/components/tools/status-badge"
import { ToolForm } from "@/components/tools/tool-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { ApiError, apiDeleteTool, apiTool, type Tool } from "@/lib/api"
import { formatRole } from "@/lib/roles"

const READOUT_LABEL =
  "font-console text-[10px] uppercase tracking-[0.2em] text-accent-cyan/80"

const SECTION_LABEL =
  "font-console text-xs uppercase tracking-wider text-muted-foreground"

function formatDifficulty(difficulty: string): string {
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1)
}

export function ToolDetail({ id }: { id: string }) {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  const [response, setResponse] = useState<{
    key: string
    tool?: Tool
    notFound?: boolean
    error?: boolean
  } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login")
    }
  }, [authLoading, user, router])

  const requestKey = `${id}:${reloadKey}`

  useEffect(() => {
    if (!user) return
    let active = true
    apiTool(Number(id))
      .then((data) => {
        if (active) setResponse({ key: requestKey, tool: data })
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 404) {
          setResponse({ key: requestKey, notFound: true })
        } else if (!(err instanceof ApiError && err.status === 401)) {
          setResponse({ key: requestKey, error: true })
        }
      })
    return () => {
      active = false
    }
  }, [requestKey, id, user])

  if (authLoading || !user) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <p className="font-console text-xs uppercase tracking-[0.3em] text-muted-foreground">
          Loading...
        </p>
      </main>
    )
  }

  const loading = response === null || response.key !== requestKey
  const tool = !loading && response?.tool ? response.tool : null
  const notFound = !loading && response?.notFound === true
  const error = !loading && response?.error === true
  const canManage =
    !!tool &&
    !!user &&
    (user.role === "owner" || tool.author?.id === user.id)

  async function handleDelete() {
    if (!tool) return
    setDeleting(true)
    try {
      await apiDeleteTool(tool.id)
      toast.success("Tool deleted.")
      router.push("/tools")
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not delete the tool."
      )
      setDeleting(false)
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2.5 font-console text-xs uppercase tracking-wider"
        >
          <Link href="/tools">
            <ArrowLeftIcon aria-hidden />
            Back to tools
          </Link>
        </Button>
        {canManage && tool && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <PencilIcon aria-hidden />
              Edit
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2Icon aria-hidden />
              Delete
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          <div className="clip-chamfer-sm h-8 w-1/2 animate-pulse bg-muted" />
          <div className="clip-chamfer-sm h-40 animate-pulse bg-muted" />
        </div>
      ) : notFound ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-console text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              {'// Signal lost'}
            </p>
            <p className="mt-2 font-medium">Tool not found.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              It may have been removed, or you do not have access to it.
            </p>
          </CardContent>
        </Card>
      ) : error || !tool ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-medium">Could not load the tool.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          <Card>
            <CardHeader className="relative overflow-hidden">
              <div
                aria-hidden
                className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-accent-cyan/10 blur-3xl"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute -top-12 left-1/4 size-44 rounded-full bg-primary/15 blur-3xl"
              />
              <div className="relative grid gap-2">
                <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
                  {'// Dossier'}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h1 className="text-2xl font-semibold tracking-tight">
                    <span className="text-gradient">{tool.name}</span>
                  </h1>
                  <StatusBadge status={tool.status} />
                </div>
                <div aria-hidden className="divider-angle mt-1" />
              </div>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {tool.categories.length > 0 && (
                  <section className="grid gap-1.5">
                    <h2 className={READOUT_LABEL}>Classification</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {tool.categories.map((category) => (
                        <Badge key={category.id} variant="outline">
                          {category.name}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}
                {tool.roles.length > 0 && (
                  <section className="grid gap-1.5">
                    <h2 className={READOUT_LABEL}>Access scope</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {tool.roles.map((role) => (
                        <Badge key={role.id} variant="secondary">
                          {formatRole(role.name)}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}
                {tool.tags.length > 0 && (
                  <section className="grid gap-1.5 sm:col-span-2">
                    <h2 className={READOUT_LABEL}>Tags</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {tool.tags.map((tag) => (
                        <Badge key={tag.id} variant="ghost">
                          #{tag.name}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}
                {(tool.author || tool.created_at || tool.difficulty) && (
                  <section className="grid gap-1.5 sm:col-span-2">
                    <h2 className={READOUT_LABEL}>Origin</h2>
                    <div className="grid gap-0.5 font-console text-xs text-muted-foreground">
                      {tool.author && <p>OPERATOR // {tool.author.name}</p>}
                      {tool.created_at && (
                        <p>
                          LOGGED //{" "}
                          {new Date(tool.created_at).toLocaleDateString()}
                        </p>
                      )}
                      {tool.difficulty && (
                        <p>LEVEL // {formatDifficulty(tool.difficulty)}</p>
                      )}
                    </div>
                  </section>
                )}
              </div>

              {tool.status === "rejected" && tool.rejection_reason && (
                <p className="clip-chamfer-sm border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  Rejected: {tool.rejection_reason}
                </p>
              )}

              <Separator />

              <section className="grid gap-1">
                <h2 className={SECTION_LABEL}>Description</h2>
                <p className="text-sm text-muted-foreground">
                  {tool.description}
                </p>
              </section>

              <section className="grid gap-1">
                <h2 className={SECTION_LABEL}>Usage</h2>
                <p className="text-sm text-muted-foreground">{tool.usage}</p>
              </section>

              {tool.examples && (
                <section className="grid gap-1">
                  <h2 className={SECTION_LABEL}>Examples</h2>
                  <p className="text-sm text-muted-foreground">
                    {tool.examples}
                  </p>
                </section>
              )}

              {tool.docs_markdown && (
                <section className="grid gap-1">
                  <h2 className={SECTION_LABEL}>Documentation</h2>
                  <pre className="clip-chamfer-sm overflow-x-auto border bg-muted/60 p-3 font-console text-xs whitespace-pre-wrap">
                    {tool.docs_markdown}
                  </pre>
                </section>
              )}

              {tool.links.length > 0 && (
                <section className="grid gap-1">
                  <h2 className={SECTION_LABEL}>Links</h2>
                  <ul className="grid gap-1 text-sm">
                    {tool.links.map((link) => (
                      <li key={link.id}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:text-accent-cyan hover:underline"
                        >
                          {link.label ?? link.type}
                          <ExternalLinkIcon aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {tool.images && tool.images.length > 0 && (
                <section className="grid gap-2">
                  <h2 className={SECTION_LABEL}>Screenshots</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {tool.images.map((image) => (
                      <figure
                        key={image.id}
                        className="clip-chamfer hud-corner border bg-muted/40 p-1"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image.url}
                          alt={image.original_name}
                          className="w-full object-cover"
                        />
                      </figure>
                    ))}
                  </div>
                </section>
              )}

              <Button asChild className="w-fit hover:glow-cyan">
                <a href={tool.url} target="_blank" rel="noreferrer">
                  Visit tool
                  <ExternalLinkIcon aria-hidden />
                </a>
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {tool && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit tool</DialogTitle>
              <DialogDescription>
                Update the tool details. Changes are saved to the server.
              </DialogDescription>
            </DialogHeader>
            <ToolForm
              tool={tool}
              onSaved={() => {
                setEditOpen(false)
                setReloadKey((key) => key + 1)
              }}
              onCancel={() => setEditOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete tool</DialogTitle>
            <DialogDescription>
              {tool
                ? `"${tool.name}" will be permanently deleted. This cannot be undone.`
                : "This tool will be permanently deleted. This cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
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