import { Suspense } from "react"
import { UsersPanel } from "@/components/admin/users-panel"

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          Loading...
        </main>
      }
    >
      <UsersPanel />
    </Suspense>
  )
}