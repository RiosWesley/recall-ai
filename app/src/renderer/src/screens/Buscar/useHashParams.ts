import { useCallback } from 'react'
import { useHashRoute } from '../../router/useHashRoute'

export type ParamPatch = Record<string, string | undefined>

/**
 * Screen state lives in the hash query so every state can be deep-linked and
 * screenshotted. Writes replace the history entry (typing must not push one per key).
 */
export function useHashParams() {
  const route = useHashRoute()
  const set = useCallback((patch: ParamPatch, push = false) => {
    const raw = window.location.hash.replace(/^#\/?/, '')
    const [path, query = ''] = raw.split('?')
    const params = new URLSearchParams(query)
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === '') params.delete(k)
      else params.set(k, v)
    }
    const qs = params.toString()
    const hash = `#/${path}${qs ? `?${qs}` : ''}`
    if (hash === window.location.hash) return
    if (push) history.pushState(null, '', hash)
    else history.replaceState(null, '', hash)
    // useHashRoute listens to hashchange; replace/pushState do not fire it
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }, [])
  return { params: route.params, set }
}
