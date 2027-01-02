import { Button } from "@/components/ui/button"

interface PaginationControlsProps {
  page: number
  lastPage: number
  onPageChange: (page: number) => void
  labelClassName?: string
}

export function PaginationControls({
  page,
  lastPage,
  onPageChange,
  labelClassName = "font-console text-xs text-muted-foreground",
}: PaginationControlsProps) {
  return (
    <div className="mt-6 flex items-center justify-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </Button>
      <span className={labelClassName}>
        Page {page} of {lastPage}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= lastPage}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </Button>
    </div>
  )
}