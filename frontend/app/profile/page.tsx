"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { TwoFactorCard } from "@/components/profile/two-factor-card"
import { StatusBadge } from "@/components/tools/status-badge"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { apiProfileTools, type Tool } from "@/lib/api"
import { formatRole } from "@/lib/roles"

export default function ProfilePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [tools, setTools] = useState<Tool[] | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login")
    }
  }, [loading, user, router])

  useEffect(() => {
    if (!user) return
    let active = true
    apiProfileTools()
      .then((data) => {
        if (active) setTools(data)
      })
      .catch(() => {
        if (active) setTools([])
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
        className="pointer-events-none absolute top-40 -left-24 size-64 rounded-full bg-primary/10 blur-3xl"
      />

      <header className="relative mb-6">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
          {'// Operator profile'}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Operator <span className="text-gradient">profile</span>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your account details.
        </p>
        <div aria-hidden className="divider-angle mt-4" />
      </header>

      <div className="relative grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="font-console text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Identity record
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <p className="flex items-baseline gap-2">
              <span className="w-28 shrink-0 font-console text-[10px] uppercase tracking-wider text-muted-foreground">
                Name
              </span>
              <span className="font-medium">{user.name}</span>
            </p>
            <p className="flex items-baseline gap-2">
              <span className="w-28 shrink-0 font-console text-[10px] uppercase tracking-wider text-muted-foreground">
                Email
              </span>
              <span>{user.email}</span>
            </p>
            <p className="flex items-baseline gap-2">
              <span className="w-28 shrink-0 font-console text-[10px] uppercase tracking-wider text-muted-foreground">
                Role
              </span>
              <Badge variant="secondary">{formatRole(user.role)}</Badge>
            </p>
            <p className="flex items-baseline gap-2">
              <span className="w-28 shrink-0 font-console text-[10px] uppercase tracking-wider text-muted-foreground">
                Member since
              </span>
              <span className="font-console text-xs">
                {new Date(user.created_at).toLocaleDateString()}
              </span>
            </p>
          </CardContent>
        </Card>

        <TwoFactorCard />

        <Card>
          <CardHeader>
            <CardTitle>My tools</CardTitle>
            <CardDescription>Tools you suggested.</CardDescription>
          </CardHeader>
          <CardContent>
            {tools === null ? (
              <p className="font-console text-xs text-muted-foreground">
                Loading...
              </p>
            ) : tools.length === 0 ? (
              <p className="clip-chamfer-sm border bg-card/60 p-4 text-sm text-muted-foreground">
                You have not suggested any tools yet.
              </p>
            ) : (
              <ul className="grid gap-2">
                {tools.map((tool) => (
                  <li
                    key={tool.id}
                    className="flex items-center justify-between gap-3 border-l-2 border-l-primary/30 px-3 py-2 transition-colors hover:border-l-accent-cyan/60 hover:bg-accent-cyan/5"
                  >
                    <Link
                      href={`/tools/${tool.id}`}
                      className="font-medium hover:text-accent-cyan hover:underline"
                    >
                      {tool.name}
                    </Link>
                    <div className="flex items-center gap-2">
                      <span className="font-console text-[10px] uppercase tracking-wider text-muted-foreground">
                        {new Date(tool.created_at).toLocaleDateString()}
                      </span>
                      <StatusBadge status={tool.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}