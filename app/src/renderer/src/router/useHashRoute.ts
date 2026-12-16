import { useSyncExternalStore } from 'react'

// Hash routing so dist/index.html works from file://. Routes look like #/pessoas/p-thiago?q=x

export interface Route {
  /** path segments, e.g. ['pessoas', 'p-thiago'] */
  segments: string[]
  params: URLSearchParams
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  window.addEventListener('hashchange', cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('hashchange', cb)
  }
}

const getHash = () => window.location.hash

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  return { segments: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) }
}

export function useHashRoute(): Route {
  return parseHash(useSyncExternalStore(subscribe, getHash))
}

/**
 * Navigate immediately. Continuity comes from CSS (nav droplet, content settle,
 * person FLIP), never from blocking view transitions, so the next click always lands.
 */
export function navigate(path: string) {
  const hash = `#${path.startsWith('/') ? path : `/${path}`}`
  if (hash === window.location.hash) return
  history.pushState(null, '', hash)
  emit()
}
