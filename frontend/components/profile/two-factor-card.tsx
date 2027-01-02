"use client"

import { useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"
import QRCode from "qrcode"
import { ShieldIcon } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  api2faConfirm,
  api2faDisable,
  api2faSetup,
  ApiError,
  type TwoFactorMethod,
} from "@/lib/api"

type Phase = "idle" | "password" | "code" | "recovery"

interface SetupState {
  method: TwoFactorMethod
  secret?: string
  otpauthUrl?: string
}

export function TwoFactorCard() {
  const { user, refreshUser } = useAuth()
  const [phase, setPhase] = useState<Phase>("idle")
  const [setup, setSetup] = useState<SetupState | null>(null)
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [disableOpen, setDisableOpen] = useState(false)
  const [disablePassword, setDisablePassword] = useState("")

  const enabled = Boolean(user?.two_factor_method)

  useEffect(() => {
    if (!setup?.otpauthUrl) return
    let active = true
    QRCode.toDataURL(setup.otpauthUrl, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl(null)
      })
    return () => {
      active = false
    }
  }, [setup])

  function resetFlow() {
    setPhase("idle")
    setSetup(null)
    setPassword("")
    setCode("")
    setError(null)
    setQrDataUrl(null)
    setRecoveryCodes([])
  }

  async function startSetup(method: TwoFactorMethod) {
    if (enabled) {
      setError(null)
      setSetup({ method })
      setPhase("password")
      return
    }
    await runSetup(method, undefined)
  }

  async function runSetup(method: TwoFactorMethod, currentPassword?: string) {
    setBusy(true)
    setError(null)
    setQrDataUrl(null)
    try {
      const result = await api2faSetup(method, currentPassword)
      setSetup({
        method,
        secret: result.secret,
        otpauthUrl: result.otpauth_url,
      })
      setPhase("code")
      if (method === "email" && result.message) {
        toast.success(result.message)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setup failed.")
      if (currentPassword !== undefined) {
        setPhase("password")
      } else {
        setPhase("idle")
      }
    } finally {
      setBusy(false)
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!setup) return
    await runSetup(setup.method, password)
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!setup) return
    setBusy(true)
    setError(null)
    try {
      const result = await api2faConfirm(code)
      await refreshUser()
      if (setup.method === "totp" && result.recovery_codes) {
        setRecoveryCodes(result.recovery_codes)
        setPhase("recovery")
      } else {
        toast.success(
          result.message ?? "Two-factor authentication enabled."
        )
        resetFlow()
      }
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Verification failed."
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleDisableSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api2faDisable(disablePassword)
      await refreshUser()
      toast.success("Two-factor authentication disabled.")
      setDisableOpen(false)
      setDisablePassword("")
      resetFlow()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Disabling failed.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="relative overflow-hidden">
      <div
        aria-hidden
        className={`pointer-events-none absolute -top-16 -right-16 size-56 rounded-full blur-3xl ${
          enabled ? "bg-accent-cyan/10" : "bg-accent-amber/10"
        }`}
      />
      <CardHeader className="relative">
        <p className="font-console text-[10px] uppercase tracking-[0.3em] text-accent-cyan">
          Security module // 2FA
        </p>
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className={`clip-chamfer-sm mt-0.5 flex size-10 shrink-0 items-center justify-center ${
              enabled
                ? "bg-accent-cyan/15 text-accent-cyan shadow-[0_0_14px_-4px_var(--accent-cyan)]"
                : "bg-accent-amber/15 text-accent-amber shadow-[0_0_14px_-4px_var(--accent-amber)]"
            }`}
          >
            <ShieldIcon className="size-5" />
          </span>
          <div className="grid gap-1">
            <CardTitle>Two-factor authentication</CardTitle>
            <CardDescription>
              {enabled
                ? `Enabled via ${user?.two_factor_method === "totp" ? "authenticator app" : "email"}.`
                : "Add a second layer of protection to your account."}
            </CardDescription>
            <p className="mt-0.5 flex items-center gap-1.5 font-console text-[10px] uppercase tracking-wider">
              <span
                aria-hidden
                className={`size-1.5 rounded-full ${
                  enabled ? "bg-accent-cyan pulse-node" : "bg-accent-amber"
                }`}
              />
              <span
                className={
                  enabled ? "text-accent-cyan" : "text-accent-amber"
                }
              >
                {enabled ? "Shield online" : "Shield standby"}
              </span>
            </p>
          </div>
        </div>
        <div aria-hidden className="divider-angle mt-2" />
      </CardHeader>
      <CardContent className="grid gap-4">
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {phase === "idle" ? (
          enabled ? (
            <Button
              type="button"
              variant="destructive"
              className="w-fit"
              onClick={() => setDisableOpen(true)}
            >
              Disable 2FA
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy}
                onClick={() => void startSetup("email")}
              >
                Enable with email
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void startSetup("totp")}
              >
                Enable with authenticator app
              </Button>
            </div>
          )
        ) : null}

        {phase === "password" && setup ? (
          <form onSubmit={handlePasswordSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="2fa-current-password">Current password</Label>
              <Input
                id="2fa-current-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Confirming..." : "Confirm password"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={resetFlow}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {phase === "code" && setup ? (
          <form onSubmit={handleCodeSubmit} className="grid gap-4">
            {setup.method === "totp" ? (
              <div className="grid gap-3">
                <div className="clip-chamfer-sm relative w-fit overflow-hidden border bg-card p-2 glow-cyan">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt="QR code with the TOTP secret"
                      className="size-[220px] border"
                    />
                  ) : (
                    <div className="size-[220px] border" aria-hidden />
                  )}
                  <span
                    aria-hidden
                    className="sweep pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-transparent via-accent-cyan/25 to-transparent"
                  />
                </div>
                {setup.secret ? (
                  <div className="grid gap-1">
                    <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                      Manual key
                    </p>
                    <p className="clip-chamfer-sm break-all border bg-muted/60 p-2 font-console text-xs">
                      {setup.secret}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Enter the verification code we sent to your email.
              </p>
            )}
            <div className="grid gap-2">
              <Label htmlFor="2fa-code">Code</Label>
              <Input
                id="2fa-code"
                autoComplete="one-time-code"
                inputMode="text"
                required
                placeholder="123456"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Verifying..." : "Verify and enable"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={resetFlow}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {phase === "recovery" ? (
          <div className="grid gap-4">
            <p className="clip-chamfer-sm border border-accent-amber/30 bg-accent-amber/10 p-3 text-sm text-accent-amber">
              Save your recovery codes now. They are shown only once.
            </p>
            <div className="grid gap-1">
              <p className="font-console text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                Recovery codes
              </p>
              <ul className="clip-chamfer-sm grid gap-1 border bg-muted/60 p-3 font-console text-sm">
                {recoveryCodes.map((recoveryCode) => (
                  <li key={recoveryCode}>{recoveryCode}</li>
                ))}
              </ul>
            </div>
            <Button type="button" className="w-fit" onClick={resetFlow}>
              Done
            </Button>
          </div>
        ) : null}

        <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Disable two-factor authentication</DialogTitle>
              <DialogDescription>
                Enter your password to disable 2FA for your account.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleDisableSubmit} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="2fa-disable-password">Password</Label>
                <Input
                  id="2fa-disable-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={disablePassword}
                  onChange={(event) => setDisablePassword(event.target.value)}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDisableOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={busy}>
                  {busy ? "Disabling..." : "Disable 2FA"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}