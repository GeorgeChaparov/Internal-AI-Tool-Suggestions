import type { ToolStatus } from "@/lib/api"

const STATUS_LABELS: Record<ToolStatus, string> = {
  approved: "Approved",
  pending: "Pending",
  rejected: "Rejected",
}

const STATUS_CHIP: Record<ToolStatus, string> = {
  approved: "border-accent-cyan/30 bg-accent-cyan/10 text-accent-cyan",
  pending: "border-accent-amber/30 bg-accent-amber/15 text-accent-amber",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
}

const STATUS_LAMP: Record<ToolStatus, string> = {
  approved: "bg-accent-cyan",
  pending: "bg-accent-amber",
  rejected: "bg-destructive",
}

export function StatusBadge({ status }: { status: ToolStatus }) {
  const chip = STATUS_CHIP[status] ?? STATUS_CHIP.pending
  const lamp = STATUS_LAMP[status] ?? STATUS_LAMP.pending

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 ${chip}`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${lamp} ${status === "pending" ? "pulse-node" : ""}`}
      />
      <span className="font-console text-[10px] uppercase tracking-wider">
        {STATUS_LABELS[status] ?? status}
      </span>
    </span>
  )
}