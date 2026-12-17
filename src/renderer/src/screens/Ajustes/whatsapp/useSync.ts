import { useState } from 'react'
import { errorText, useIpc } from '../../../data/useIpc'

/** The connection's state and conversations, read again whenever main says they changed. */
export function useSync() {
  const status = useIpc('sync:status', [], ['sync:changed'])
  const chats = useIpc('sync:chats', [], ['sync:changed'])
  return { status, chats }
}

/** Runs one action at a time and keeps its error to show next to the controls. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}
