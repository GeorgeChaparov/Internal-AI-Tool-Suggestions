"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatRole } from "@/lib/roles"

export default function DashboardPage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login")
    }
  }, [loading, user, router])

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
    </main>
  )
}