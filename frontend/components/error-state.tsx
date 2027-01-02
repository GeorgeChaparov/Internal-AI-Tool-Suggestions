import { Button } from "@/components/ui/button"

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="clip-chamfer-sm border border-destructive/30 bg-destructive/5 p-8 text-center">
      <p className="font-console text-[10px] uppercase tracking-[0.3em] text-destructive">
        {'// Signal corrupted'}
      </p>
      <p className="mt-2 font-medium">{message}</p>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={onRetry}
      >
        Retry
      </Button>
    </div>
  )
}