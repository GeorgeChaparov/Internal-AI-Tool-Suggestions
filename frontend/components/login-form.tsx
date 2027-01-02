"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { LockIcon } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError, api2faResend } from "@/lib/api"

export function LoginForm() {
  const { login, verifyTwoFactor } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [step, setStep] = useState<"credentials" | "challenge">("credentials")
  const [challengeMethod, setChallengeMethod] = useState<"email" | "totp">(
    "email"
  )
  const [code, setCode] = useState("")
  const [resending, setResending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const user = await login(email, password)
      toast.success(`Welcome, ${user.name}!`)
      router.push("/dashboard")
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 403 &&
        error.payload?.two_factor_required === true
      ) {
        setChallengeMethod(
          error.payload.two_factor_method === "totp" ? "totp" : "email"
        )
        setStep("challenge")
        return
      }
      toast.error(error instanceof Error ? error.message : "Login failed.")
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const user = await verifyTwoFactor(code)
      toast.success(`Welcome, ${user.name}!`)
      router.push("/dashboard")
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 401 ||
          error.message === "Too many attempts. Please log in again.")
      ) {
        toast.error(error.message)
        setStep("credentials")
        setCode("")
      } else {
        toast.error(
          error instanceof Error ? error.message : "Verification failed."
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend() {
    setResending(true)
    try {
      const result = await api2faResend()
      toast.success(result.message)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Resending the code failed."
      )
    } finally {
      setResending(false)
    }
  }

  if (step === "challenge") {
    return (
      <Card className="hud-corner w-full max-w-sm bg-card/90 backdrop-blur">
        <CardHeader>
          <p className="font-console text-xs uppercase tracking-widest text-accent-cyan">
            Verification
          </p>
          <CardTitle>Two-factor authentication</CardTitle>
          <CardDescription>
            {challengeMethod === "email"
              ? "Enter the verification code we sent to your email."
              : "Enter the code from your authenticator app, or a recovery code."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleVerify} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="code">Code</Label>
              <Input
                id="code"
                autoComplete="one-time-code"
                inputMode="text"
                required
                placeholder="123456"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Verifying..." : "Verify"}
            </Button>
            {challengeMethod === "email" ? (
              <Button
                type="button"
                variant="ghost"
                disabled={resending || submitting}
                onClick={() => void handleResend()}
              >
                {resending ? "Sending..." : "Resend code"}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setStep("credentials")
                setCode("")
              }}
            >
              Back to log in
            </Button>
            <p className="font-console flex items-center justify-center gap-1.5 text-center text-[10px] uppercase tracking-widest text-muted-foreground">
              <LockIcon className="size-3 text-accent-cyan" aria-hidden />
              Encrypted connection
            </p>
          </form>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="hud-corner w-full max-w-sm bg-card/90 backdrop-blur">
      <CardHeader>
        <CardTitle>Log in</CardTitle>
        <CardDescription>
          Use your company account to sign in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Log in"}
          </Button>
          <p className="font-console flex items-center justify-center gap-1.5 text-center text-[10px] uppercase tracking-widest text-muted-foreground">
            <LockIcon className="size-3 text-accent-cyan" aria-hidden />
            Encrypted connection
          </p>
        </form>
      </CardContent>
    </Card>
  )
}