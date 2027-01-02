"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { CheckIcon, ClockIcon, XIcon } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { apiDashboard, apiTools, type Tool, type ToolCounts } from "@/lib/api"
import { formatRole } from "@/lib/roles"
import { ToolCard } from "@/components/tools/tool-card"

const READOUT_LABEL =
  "font-console text-[10px] uppercase tracking-wider text-muted-foreground"

function ReadoutTile({
  label,
  value,
  icon,
  accent,
}: {
  label: string
  value: number
  icon: ReactNode
  accent: string
}) {
  return (
    <div className="clip-chamfer-sm relative border bg-card/60 p-4 transition-colors hover:bg-card">
      <span
        aria-hidden
        className={`clip-chamfer-sm flex size-8 items-center justify-center ${accent}`}
      >
        {icon}
      </span>
      <p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p>
      <p className={`mt-1 ${READOUT_LABEL}`}>{label}</p>
    </div>
  )
}

export default function DashboardPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [counts, setCounts] = useState<ToolCounts | null>(null)
  const [recommended, setRecommended] = useState<Tool[] | "loading" | null>(
    "loading"
  )

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login")
    }
  }, [loading, user, router])

  useEffect(() => {
    if (!user) return
    let active = true
    apiDashboard()
      .then((data) => {
        if (active) setCounts(data)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    let active = true
    apiTools({ role: user.role })
      .then((page) => {
        if (!active) return
        const approved = page.data.filter((tool) => tool.status === "approved")
        setRecommended(approved.slice(0, 6))
      })
      .catch(() => {
        if (active) setRecommended(null)
      })
    return () => {
      active = false
    }
  }, [user])

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <p className="font-console text-xs uppercase tracking-widest text-accent-cyan">
          Loading...
        </p>
      </main>
    )
  }

  if (!user) {
    return null
  }

  return (
    <main className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-10 right-0 size-72 rounded-full bg-accent-cyan/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-24 -left-24 size-64 rounded-full bg-primary/10 blur-3xl"
      />

      <header className="relative">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
          {'// Mission control'}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Welcome, <span className="text-gradient">{user.name}</span>!
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your role is {formatRole(user.role)}.
        </p>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      <div className="clip-chamfer-sm relative mt-6 border bg-card/60 p-4">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          Operator // Identity feed
        </p>
        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <p className="flex items-baseline gap-2">
            <span className={`${READOUT_LABEL} shrink-0`}>ID</span>
            <span className="font-console text-xs tabular-nums">{user.id}</span>
          </p>
          <p className="flex items-baseline gap-2">
            <span className={`${READOUT_LABEL} shrink-0`}>Email</span>
            <span className="truncate">{user.email}</span>
          </p>
        </div>
        <Badge variant="secondary" className="mt-3 w-fit">
          {formatRole(user.role)}
        </Badge>
      </div>

      {counts && (
        <div
          className="mt-8 grid gap-4 sm:grid-cols-3"
          aria-label="Tool counts"
        >
          <ReadoutTile
            label="Pending"
            value={counts.pending}
            accent="bg-accent-amber/15 text-accent-amber shadow-[0_0_14px_-4px_var(--accent-amber)]"
            icon={<ClockIcon className="size-4" />}
          />
          <ReadoutTile
            label="Approved"
            value={counts.approved}
            accent="bg-accent-cyan/15 text-accent-cyan shadow-[0_0_14px_-4px_var(--accent-cyan)]"
            icon={<CheckIcon className="size-4" />}
          />
          <ReadoutTile
            label="Rejected"
            value={counts.rejected}
            accent="bg-destructive/15 text-destructive"
            icon={<XIcon className="size-4" />}
          />
        </div>
      )}

      {recommended !== null && (
        <section className="mt-10" aria-label="Recommended for your role">
          <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
            {'// Priority queue'}
          </p>
          <h2 className="mt-1 text-xl font-semibold">
            Recommended for your role
          </h2>
          <div aria-hidden className="divider-angle mt-3" />
          {recommended === "loading" ? (
            <p className="mt-4 font-console text-xs text-muted-foreground">
              Loading...
            </p>
          ) : recommended.length > 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recommended.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          ) : (
            <p className="clip-chamfer-sm mt-4 border bg-card/60 p-4 text-sm text-muted-foreground">
              No recommended tools for your role yet.
            </p>
          )}
        </section>
      )}
    </main>
  )
}