"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { apiDashboard, apiTools, type Tool, type ToolCounts } from "@/lib/api"
import { formatRole } from "@/lib/roles"
import { ToolCard } from "@/components/tools/tool-card"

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
        Loading...
      </main>
    )
  }

  if (!user) {
    return null
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">
            Welcome, {user.name}! Your role is {formatRole(user.role)}.
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-muted-foreground">
          <p>User ID: {user.id}</p>
          <p>Email: {user.email}</p>
          <Badge variant="secondary" className="w-fit">
            {formatRole(user.role)}
          </Badge>
        </CardContent>
      </Card>

      {counts && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3" aria-label="Tool counts">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pending
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {counts.pending}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Approved
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {counts.approved}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Rejected
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {counts.rejected}
            </CardContent>
          </Card>
        </div>
      )}

      {recommended !== null && (
        <section className="mt-8" aria-label="Recommended for your role">
          <h2 className="text-xl font-semibold">Recommended for your role</h2>
          {recommended === "loading" ? (
            <p className="mt-4 text-sm text-muted-foreground">Loading...</p>
          ) : recommended.length > 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recommended.map((tool) => (
                <ToolCard key={tool.id} tool={tool} />
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg border p-4 text-sm text-muted-foreground">
              No recommended tools for your role yet.
            </p>
          )}
        </section>
      )}
    </main>
  )
}
