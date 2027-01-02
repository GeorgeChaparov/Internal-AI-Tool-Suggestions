"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LogOutIcon, MenuIcon, SparklesIcon, UserIcon } from "lucide-react"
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
  { href: "/tools", label: "Tools" },
  { href: "/dashboard", label: "Dashboard", requiresAuth: true },
  { href: "/admin", label: "Admin", requiresAuth: true, roles: ["owner"] },
]

export function SiteHeader() {
  const { user, loading, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.requiresAuth && !user) return false
    if (item.roles && (!user || !item.roles.includes(user.role))) return false
    return true
  })

  async function handleLogout() {
    try {
      await logout()
      toast.success("You have been logged out.")
      router.push("/login")
    } catch {
      toast.error("Logout failed. Please try again.")
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-background/75 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent" />
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="clip-chamfer-sm flex size-8 items-center justify-center bg-primary/15 text-primary glow-primary">
              <SparklesIcon className="size-4" aria-hidden />
            </span>
            <span className="flex items-baseline gap-2">
              <span className="text-sm font-semibold">
                <span className="text-gradient">AI</span> Tools Hub
              </span>
              <span className="font-console hidden text-[10px] uppercase tracking-widest text-muted-foreground md:inline">
                {"//"} internal console
              </span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {visibleItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <Button
                  key={item.href}
                  asChild
                  variant="ghost"
                  size="sm"
                  className={
                    active
                      ? "bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/15 hover:text-accent-cyan"
                      : "hover:bg-accent-cyan/10 hover:text-accent-cyan"
                  }
                >
                  <Link href={item.href}>{item.label}</Link>
                </Button>
              )
            })}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="sm:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MenuIcon aria-hidden />
          </Button>
          {loading ? null : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <UserIcon aria-hidden />
                  {user.name}
                  <span
                    aria-hidden
                    className="pulse-node size-1.5 rounded-full bg-accent-cyan"
                  />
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
            <Button asChild size="sm" className="clip-chamfer-sm">
              <Link href="/login">Log in</Link>
            </Button>
          )}
        </div>
      </div>
      {menuOpen ? (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="border-t bg-background/90 backdrop-blur sm:hidden"
        >
          <div aria-hidden className="divider-angle" />
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-2">
            {visibleItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <Button
                  key={item.href}
                  asChild
                  variant="ghost"
                  size="sm"
                  className={
                    active
                      ? "justify-start bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/15 hover:text-accent-cyan"
                      : "justify-start hover:bg-accent-cyan/10 hover:text-accent-cyan"
                  }
                  onClick={() => setMenuOpen(false)}
                >
                  <Link href={item.href}>{item.label}</Link>
                </Button>
              )
            })}
          </div>
        </nav>
      ) : null}
    </header>
  )
}