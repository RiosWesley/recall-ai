import { useCallback, useEffect, useState } from 'react'
import type { UiLocalTask } from '../../../../../../shared/api.ts'
import { recall } from '../../../../data/bridge'
import { errorText, useIpc } from '../../../../data/useIpc'

/** The local engine's state, the download running now with live progress, and the actions on it. */
export function useLocal() {
  const status = useIpc('local:status', [], ['engine:changed'])
  const [live, setLive] = useState<UiLocalTask | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { reload } = status

  useEffect(() => recall.on('local:progress', setLive), [])
  const task = status.data?.task ? (live?.target === status.data.task.target ? live : status.data.task) : null

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      setError(null)
      try {
        await fn()
      } catch (err) {
        setError(errorText(err))
      } finally {
        setLive(null)
        reload()
      }
    },
    [reload],
  )

  /** Downloads the pieces in order; stops at the first that fails or is cancelled. */
  const install = useCallback((targets: string[]) => run(async () => {
    for (const t of targets) await recall.invoke('local:install', t)
  }), [run])
  const remove = useCallback((target: string) => run(() => recall.invoke('local:remove', target)), [run])
  const cancel = useCallback(() => void recall.invoke('local:cancel'), [])

  return { status: status.data, loadError: status.error, task, error, install, remove, cancel }
}
