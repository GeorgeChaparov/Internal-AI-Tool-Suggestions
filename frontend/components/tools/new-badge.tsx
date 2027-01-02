import { Badge } from "@/components/ui/badge"

const NEW_THRESHOLD_MS = 3 * 24 * 60 * 60 * 1000
const RENDERED_AT = Date.now()

export function NewBadge({ createdAt }: { createdAt: string }) {
  const created = new Date(createdAt).getTime()

  if (Number.isNaN(created) || RENDERED_AT - created >= NEW_THRESHOLD_MS) {
    return null
  }

  return (
    <Badge variant="secondary">New</Badge>
  )
}