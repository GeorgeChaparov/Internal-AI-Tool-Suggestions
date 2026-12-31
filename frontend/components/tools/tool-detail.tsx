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
  CardTitle,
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
        Loading...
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
        <Button asChild variant="ghost" size="sm" className="-ml-2.5">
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
          <div className="h-8 w-1/2 animate-pulse rounded-lg bg-muted" />
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : notFound ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-medium">Tool not found.</p>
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
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-2xl">
                <span>{tool.name}</span>
                <StatusBadge status={tool.status} />
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {tool.author ? `Added by ${tool.author.name}` : ""}
                {tool.created_at
                  ? ` on ${new Date(tool.created_at).toLocaleDateString()}`
                  : ""}
                {tool.difficulty
                  ? ` · ${formatDifficulty(tool.difficulty)}`
                  : ""}
              </p>
            </CardHeader>
            <CardContent className="grid gap-4">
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
                {tool.tags.map((tag) => (
                  <Badge key={tag.id} variant="ghost">
                    #{tag.name}
                  </Badge>
                ))}
              </div>

              {tool.status === "rejected" && tool.rejection_reason && (
                <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  Rejected: {tool.rejection_reason}
                </p>
              )}

              <Separator />

              <section className="grid gap-1">
                <h2 className="font-medium">Description</h2>
                <p className="text-sm text-muted-foreground">
                  {tool.description}
                </p>
              </section>

              <section className="grid gap-1">
                <h2 className="font-medium">Usage</h2>
                <p className="text-sm text-muted-foreground">{tool.usage}</p>
              </section>

              {tool.examples && (
                <section className="grid gap-1">
                  <h2 className="font-medium">Examples</h2>
                  <p className="text-sm text-muted-foreground">
                    {tool.examples}
                  </p>
                </section>
              )}

              {tool.docs_markdown && (
                <section className="grid gap-1">
                  <h2 className="font-medium">Documentation</h2>
                  <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">
                    {tool.docs_markdown}
                  </pre>
                </section>
              )}

              {tool.links.length > 0 && (
                <section className="grid gap-1">
                  <h2 className="font-medium">Links</h2>
                  <ul className="grid gap-1 text-sm">
                    {tool.links.map((link) => (
                      <li key={link.id}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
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
                <section className="grid gap-1">
                  <h2 className="font-medium">Screenshots</h2>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {tool.images.map((image) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={image.id}
                        src={image.url}
                        alt={image.original_name}
                        className="w-full rounded-lg border object-cover"
                      />
                    ))}
                  </div>
                </section>
              )}

              <Button asChild className="w-fit">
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