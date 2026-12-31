"use client"

import { useAuth } from "@/components/auth-provider"
import { CurrentTime } from "@/components/current-time"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export function LoggedInPanel() {
  const { user, loading } = useAuth()

  if (loading || !user) {
    return null
  }

  return (
    <Card className="w-full max-w-sm text-left">
      <CardHeader>
        <CardTitle>You are logged in</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm text-muted-foreground">
        <p>User ID: {user.id}</p>
        <p>
          Current time: <CurrentTime />
        </p>
      </CardContent>
    </Card>
  )
}