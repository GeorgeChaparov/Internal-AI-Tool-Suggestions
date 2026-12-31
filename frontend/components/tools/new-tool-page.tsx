"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { ToolForm } from "@/components/tools/tool-form"

export function NewToolPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login")
    }
  }, [authLoading, user, router])

  if (authLoading || !user) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        Loading...
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Add tool</h1>
      <ToolForm
        onSaved={(tool) => {
          router.push(`/tools/${tool.id}`)
        }}
      />
    </main>
  )
}