"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  api2faVerify,
  apiLogin,
  apiLogout,
  apiMe,
  onUnauthorized,
  type User,
} from "@/lib/api"

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  verifyTwoFactor: (code: string) => Promise<User>
  refreshUser: () => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    apiMe()
      .then((me) => {
        if (active) setUser(me)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => onUnauthorized(() => setUser(null)), [])

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await apiLogin(email, password)
    setUser(loggedIn)
    return loggedIn
  }, [])

  const verifyTwoFactor = useCallback(async (code: string) => {
    const loggedIn = await api2faVerify(code)
    setUser(loggedIn)
    return loggedIn
  }, [])

  const refreshUser = useCallback(async () => {
    const me = await apiMe()
    setUser(me)
    return me
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, verifyTwoFactor, refreshUser, logout }),
    [user, loading, login, verifyTwoFactor, refreshUser, logout]
  )

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}