interface EmptyStateProps {
  label: string
  message: string
  hint?: string
}

export function EmptyState({ label, message, hint }: EmptyStateProps) {
  return (
    <div className="clip-chamfer-sm border bg-card/60 p-8 text-center">
      <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
        {label}
      </p>
      <p className="mt-2 font-medium">{message}</p>
      {hint && (
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}