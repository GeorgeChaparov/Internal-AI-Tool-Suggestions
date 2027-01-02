import { type ReactNode } from "react"

interface ErrorLayoutProps {
  code: string
  label: string
  title: string
  message: string
  glowClassName: string
  glowOpacityClassName: string
  codeClassName: string
  labelClassName: string
  footer: string
  actions: ReactNode
  reference?: ReactNode
}

export function ErrorLayout({
  code,
  label,
  title,
  message,
  glowClassName,
  glowOpacityClassName,
  codeClassName,
  labelClassName,
  footer,
  actions,
  reference,
}: ErrorLayoutProps) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-16">
      <div className="relative flex flex-col items-center text-center">
        <div className="relative mb-8">
          <div className={`absolute inset-0 blur-3xl ${glowOpacityClassName}`}>
            <div className={`h-32 w-32 rounded-full ${glowClassName}`} />
          </div>
          <h1 className={`relative font-mono text-[8rem] font-bold leading-none tracking-tighter ${codeClassName}`}>
            {code}
          </h1>
        </div>

        <div className={`mb-2 font-console text-xs uppercase tracking-widest ${labelClassName}`}>
          {label}
        </div>

        <h2 className="mb-4 text-2xl font-bold tracking-tight">
          {title}
        </h2>

        <p className="mb-8 max-w-md text-sm text-muted-foreground">
          {message}
        </p>

        {reference}

        <div className="flex gap-3">
          {actions}
        </div>

        <div className="mt-12 w-full max-w-sm">
          <div className="divider-angle" />
          <p className="mt-4 font-mono text-[0.65rem] text-muted-foreground">
            {footer}
          </p>
        </div>
      </div>
    </main>
  )
}