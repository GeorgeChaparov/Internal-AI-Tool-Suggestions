import Link from "next/link"
import { ExternalLinkIcon } from "lucide-react"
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
    <Card className="relative h-full transition-colors hover:bg-muted/40">
      <CardHeader>
        <CardTitle className="flex items-start justify-between gap-2">
          <Link
            href={`/tools/${tool.id}`}
            className="after:absolute after:inset-0 hover:underline"
          >
            {tool.name}
          </Link>
          <StatusBadge status={tool.status} />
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
        <span className="truncate">
          {tool.author ? `by ${tool.author.name}` : ""}
        </span>
        <a
          href={tool.url}
          target="_blank"
          rel="noreferrer"
          className="relative z-10 inline-flex items-center gap-1 hover:text-foreground hover:underline"
        >
          Visit
          <ExternalLinkIcon aria-hidden />
        </a>
      </CardFooter>
    </Card>
  )
}