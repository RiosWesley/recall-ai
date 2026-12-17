import { useCallback, useEffect, useState } from 'react'
import type { Args, Channel, Result } from '../../../shared/ipc.ts'
import type { PushEvents } from '../../../shared/api.ts'
import { recall } from './bridge'

export interface Query<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  reload(): void
}

/** Calls a channel, keeps the last result, and calls again on the given push events. */
export function useIpc<C extends Channel>(channel: C, args: Args<C>, refreshOn: (keyof PushEvents)[] = []): Query<Result<C>> {
  const key = JSON.stringify(args)
  const [state, setState] = useState<{ key: string; data?: Result<C>; error: string | null; loading: boolean }>({ key, error: null, loading: true })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    let live = true
    setState((s) => ({ ...s, loading: true }))
    recall.invoke(channel, ...(JSON.parse(key) as Args<C>)).then(
      (data) => live && setState({ key, data, error: null, loading: false }),
      (err: unknown) => live && setState({ key, error: err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err), loading: false }),
    )
    return () => {
      live = false
    }
  }, [channel, key, tick])

  const events = refreshOn.join(',')
  useEffect(() => {
    const offs = events ? events.split(',').map((e) => recall.on(e as keyof PushEvents, reload)) : []
    return () => offs.forEach((off) => off())
  }, [events, reload])

  // a new key never shows the previous key's data as its own
  const same = state.key === key
  return { data: same ? state.data : undefined, error: same ? state.error : null, loading: !same || state.loading, reload }
}

/** Main-process errors arrive wrapped; show only the message. */
export const errorText = (err: unknown) =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
