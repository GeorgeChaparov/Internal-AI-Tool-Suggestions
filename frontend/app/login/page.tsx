import { LoginForm } from "@/components/login-form"

export default function LoginPage() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <svg
          className="absolute left-1/2 top-1/2 size-[42rem] -translate-x-1/2 -translate-y-1/2 text-primary"
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="200" cy="200" r="190" stroke="currentColor" strokeOpacity="0.08" />
          <circle cx="200" cy="200" r="150" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 8" />
          <circle cx="200" cy="200" r="110" stroke="currentColor" strokeOpacity="0.08" />
          <circle cx="200" cy="200" r="70" stroke="currentColor" strokeOpacity="0.12" strokeDasharray="2 6" />
          <path
            d="M200 40 L338.6 120 L338.6 280 L200 360 L61.4 280 L61.4 120 Z"
            stroke="currentColor"
            strokeOpacity="0.07"
          />
        </svg>
        <svg
          className="absolute -left-24 top-1/4 size-64 text-accent-cyan"
          viewBox="0 0 100 100"
          fill="none"
        >
          <path d="M20 80 L50 20 L80 80 Z" stroke="currentColor" strokeOpacity="0.12" />
          <circle cx="20" cy="80" r="3" fill="currentColor" fillOpacity="0.25" />
          <circle cx="50" cy="20" r="3" fill="currentColor" fillOpacity="0.25" />
          <circle cx="80" cy="80" r="3" fill="currentColor" fillOpacity="0.25" />
        </svg>
        <svg
          className="absolute -right-20 bottom-1/4 size-72 text-accent-amber"
          viewBox="0 0 100 100"
          fill="none"
        >
          <path d="M10 50 L30 30 L70 30 L90 50 L70 70 L30 70 Z" stroke="currentColor" strokeOpacity="0.1" />
          <circle cx="30" cy="30" r="2.5" fill="currentColor" fillOpacity="0.22" />
          <circle cx="70" cy="30" r="2.5" fill="currentColor" fillOpacity="0.22" />
          <circle cx="90" cy="50" r="2.5" fill="currentColor" fillOpacity="0.22" />
        </svg>
      </div>
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-6">
        <div className="relative w-full overflow-hidden text-center">
          <div aria-hidden className="sweep absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-cyan to-transparent" />
          <p className="font-console text-xs uppercase tracking-widest text-accent-cyan">
            Secure access
          </p>
          <h1 className="text-gradient mt-2 text-3xl font-semibold tracking-tight">
            AI Tools Hub
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with your company account to continue.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  )
}