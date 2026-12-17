import { useEffect, useSyncExternalStore } from 'react'

// How many side sheets are open. A sheet covers part of the window, so the dock gives way while one is up.
let open = 0
const listeners = new Set<() => void>()
const change = (by: number) => {
  open += by
  listeners.forEach((l) => l())
}

/** Call in a side sheet: counts it as open for as long as it is mounted. */
export function useSidePanel() {
  useEffect(() => {
    change(1)
    return () => change(-1)
  }, [])
}

/** True while any side sheet is open. */
export function useSidePanelOpen(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => open > 0,
  )
}
