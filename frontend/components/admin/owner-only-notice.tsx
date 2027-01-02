import { Card, CardContent } from "@/components/ui/card"

export function OwnerOnlyNotice() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16">
      <Card>
        <CardContent className="p-8 text-center">
          <p className="font-medium">This area is for the owner only.</p>
        </CardContent>
      </Card>
    </main>
  )
}