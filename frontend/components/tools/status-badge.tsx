import { Badge } from "@/components/ui/badge"
import type { ToolStatus } from "@/lib/api"

const STATUS_LABELS: Record<ToolStatus, string> = {
  approved: "Approved",
  pending: "Pending",
  rejected: "Rejected",
}

const STATUS_VARIANTS: Record<ToolStatus, "default" | "secondary" | "destructive"> = {
  approved: "default",
  pending: "secondary",
  rejected: "destructive",
}

export function StatusBadge({ status }: { status: ToolStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status] ?? "secondary"}>
      {STATUS_LABELS[status] ?? status}
    </Badge>
  )
}