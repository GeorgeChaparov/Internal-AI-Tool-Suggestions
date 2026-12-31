"use client"

import { useSyncExternalStore } from "react"

const emptySubscribe = () => () => {}

export function CurrentTime() {
  const time = useSyncExternalStore(
    emptySubscribe,
    () => new Date().toLocaleString(),
    () => null
  )

  if (time === null) {
    return null
  }

  return <span>{time}</span>
}