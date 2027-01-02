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
    <main className="relative mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-12 right-0 size-64 rounded-full bg-primary/10 blur-3xl"
      />
      <header className="relative mb-6">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
          {'// New unit'}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Register a <span className="text-gradient">new tool</span>
        </h1>
        <div aria-hidden className="divider-angle mt-4" />
      </header>
      <ToolForm
        onSaved={(tool) => {
          router.push(`/tools/${tool.id}`)
        }}
      />
    </main>
  )
}