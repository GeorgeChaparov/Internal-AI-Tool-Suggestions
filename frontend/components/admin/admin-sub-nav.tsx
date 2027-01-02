import Link from "next/link"
import { Button } from "@/components/ui/button"

const SECTIONS = [
  { href: "/admin", label: "Tools" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/roles", label: "Roles" },
  { href: "/admin/audit-logs", label: "Audit log" },
]

const ACTIVE_CLASS_NAME =
  "border-b-2 border-accent-cyan bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/15 hover:text-accent-cyan"

const INACTIVE_CLASS_NAME = "text-muted-foreground hover:text-foreground"

export function AdminSubNav({ activeHref }: { activeHref: string }) {
  return (
    <nav className="flex items-center gap-1" aria-label="Admin sections">
      {SECTIONS.map((section) => (
        <Button asChild key={section.href} variant="ghost" size="sm">
          <Link
            href={section.href}
            aria-current={section.href === activeHref ? "page" : undefined}
            className={
              section.href === activeHref
                ? ACTIVE_CLASS_NAME
                : INACTIVE_CLASS_NAME
            }
          >
            {section.label}
          </Link>
        </Button>
      ))}
    </nav>
  )
}