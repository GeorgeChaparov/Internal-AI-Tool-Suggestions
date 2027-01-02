import Link from "next/link"
import { CpuIcon, ExternalLinkIcon, UserIcon } from "lucide-react"
import { NewBadge } from "@/components/tools/new-badge"
import { StatusBadge } from "@/components/tools/status-badge"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatRole } from "@/lib/roles"
import type { Tool } from "@/lib/api"

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Card className="group relative h-full overflow-hidden transition-all duration-200 hover:border-accent-cyan/40 hover:glow-primary hover:bg-muted/40">
      <Link
        href={`/tools/${tool.id}`}
        className="absolute inset-0 z-[1]"
        aria-label={tool.name}
      >
        <span className="sr-only">{tool.name}</span>
      </Link>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-0.5 bg-gradient-to-b from-primary via-accent-cyan to-transparent opacity-70 transition-opacity group-hover:opacity-100"
      />
      <CardHeader>
        <CardTitle className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden
              className="clip-chamfer-sm mt-0.5 flex size-9 shrink-0 items-center justify-center bg-primary/15 text-primary shadow-[0_0_14px_-4px_var(--primary)]"
            >
              <CpuIcon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="break-words group-hover:text-accent-cyan group-hover:underline">
                {tool.name}
              </span>
              <span className="mt-0.5 block font-console text-[10px] uppercase tracking-wider text-muted-foreground/80">
                UNIT-{String(tool.id).padStart(3, "0")}
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <NewBadge createdAt={tool.created_at} />
            <StatusBadge status={tool.status} />
          </span>
        </CardTitle>
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {tool.description}
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-wrap content-start gap-1">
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
      </CardContent>
      <CardFooter className="justify-between text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1">
          <UserIcon aria-hidden className="size-3 shrink-0 text-accent-cyan/80" />
          <span className="truncate">{tool.author ? tool.author.name : "—"}</span>
        </span>
        <a
          href={tool.url}
          target="_blank"
          rel="noreferrer"
          className="relative z-10 inline-flex items-center gap-1 hover:text-accent-cyan hover:underline"
        >
          Visit
          <ExternalLinkIcon aria-hidden />
        </a>
      </CardFooter>
    </Card>
  )
}