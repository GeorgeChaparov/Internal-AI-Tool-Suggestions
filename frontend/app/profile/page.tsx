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
        Loading...
      </main>
    )
  }

  if (!user) {
    return null
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16">
      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Your account details.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <p>
              <span className="text-muted-foreground">Name: </span>
              {user.name}
            </p>
            <p>
              <span className="text-muted-foreground">Email: </span>
              {user.email}
            </p>
            <p>
              <span className="text-muted-foreground">Role: </span>
              <Badge variant="secondary">{formatRole(user.role)}</Badge>
            </p>
            <p>
              <span className="text-muted-foreground">Member since: </span>
              {new Date(user.created_at).toLocaleDateString()}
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
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : tools.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You have not suggested any tools yet.
              </p>
            ) : (
              <ul className="grid gap-3">
                {tools.map((tool) => (
                  <li
                    key={tool.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/tools/${tool.id}`}
                      className="font-medium hover:underline"
                    >
                      {tool.name}
                    </Link>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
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