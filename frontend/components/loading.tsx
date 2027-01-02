interface LoadingProps {
  className?: string
}

export function Loading({ className }: LoadingProps) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <p className={className}>Loading...</p>
    </main>
  )
}