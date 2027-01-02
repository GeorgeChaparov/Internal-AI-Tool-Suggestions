"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ApiError } from "@/lib/api"

interface UseFetchStateOptions<T> {
  key: string
  enabled?: boolean
  errorMessage?: string
  notFoundStatus?: number
  fetcher: () => Promise<T>
}

interface UseFetchStateResult<T> {
  data: T | null
  error: string | null
  notFound: boolean
  loading: boolean
  reload: () => void
}

export function useFetchState<T>({
  key,
  enabled = true,
  errorMessage = "Could not load data. Please try again.",
  notFoundStatus,
  fetcher,
}: UseFetchStateOptions<T>): UseFetchStateResult<T> {
  const [state, setState] = useState<{
    key: string
    data?: T
    error?: string
    notFound?: boolean
  } | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  }, [fetcher])

  const requestKey = `${key}:${reloadToken}`

  useEffect(() => {
    if (!enabled) return
    let active = true
    fetcherRef
      .current()
      .then((data) => {
        if (active) setState({ key: requestKey, data })
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiError) {
          if (err.status === 401) return
          if (notFoundStatus !== undefined && err.status === notFoundStatus) {
            setState({ key: requestKey, notFound: true })
            return
          }
        }
        setState({ key: requestKey, error: errorMessage })
      })
    return () => {
      active = false
    }
  }, [requestKey, enabled, errorMessage, notFoundStatus])

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1)
  }, [])

  const loading = state === null || state.key !== requestKey
  const data = !loading && state?.data !== undefined ? state.data : null
  const error = !loading && state?.error !== undefined ? state.error : null
  const notFound = !loading && state?.notFound === true

  return { data, error, notFound, loading, reload }
}