"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { LogOutIcon, SparklesIcon, UserIcon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatRole } from "@/lib/roles"

interface NavItem {
  href: string
  label: string
  requiresAuth?: boolean
  roles?: string[]
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/tools", label: "Tools" },
  { href: "/dashboard", label: "Dashboard", requiresAuth: true },
  { href: "/admin", label: "Admin", requiresAuth: true, roles: ["owner"] },
]

export function SiteHeader() {
  const { user, loading, logout } = useAuth()
  const router = useRouter()

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.requiresAuth && !user) return false
    if (item.roles && (!user || !item.roles.includes(user.role))) return false
    return true
  })

  async function handleLogout() {
    try {
      await logout()
      toast.success("You have been logged out.")
      router.push("/")
    } catch {
      toast.error("Logout failed. Please try again.")
    }
  }

  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <SparklesIcon className="size-5" aria-hidden />
            AI Tools Hub
          </Link>
          <nav className="flex items-center gap-1">
            {visibleItems.map((item) => (
              <Button key={item.href} asChild variant="ghost" size="sm">
                <Link href={item.href}>{item.label}</Link>
              </Button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          {loading ? null : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <UserIcon aria-hidden />
                  {user.name}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <div className="flex flex-col gap-1 py-1">
                    <span className="truncate text-sm font-medium text-foreground">
                      {user.name}
                    </span>
                    <span className="truncate text-xs font-normal">
                      {user.email}
                    </span>
                    <Badge variant="secondary" className="mt-1 w-fit">
                      {formatRole(user.role)}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <UserIcon aria-hidden />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    void handleLogout()
                  }}
                >
                  <LogOutIcon aria-hidden />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm">
              <Link href="/login">Log in</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}