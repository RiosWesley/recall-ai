// The appearance chosen in Ajustes, applied to the whole app through two attributes on <html>:
// data-theme ('light' | 'dark', read by tokens.css) and data-motion ('full' | 'reduce', read by the
// CSS that moves and by reducedMotion() in code). Both hold the effective value, so "seguir o
// sistema" is resolved here once and nothing else reads the Windows settings itself.
import { useSyncExternalStore } from 'react'
import type { Appearance } from '../../../shared/api.ts'
import { recall } from '../data/bridge'

let current: Appearance = { tema: 'sistema', movimento: 'sistema', fotos: true }
// the main process sets nativeTheme from the choice, so this query already follows it
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const systemReduce = window.matchMedia('(prefers-reduced-motion: reduce)')

let version = 0
const listeners = new Set<() => void>()

function apply() {
  const root = document.documentElement
  const dark = current.tema === 'escuro' || (current.tema === 'sistema' && systemDark.matches)
  root.dataset.theme = dark ? 'dark' : 'light'
  root.dataset.motion = current.movimento === 'reduzir' || systemReduce.matches ? 'reduce' : 'full'
  version++
  listeners.forEach((l) => l())
}

systemDark.addEventListener('change', apply)
systemReduce.addEventListener('change', apply)

/** Reads the saved choice before the first render, so the first frame is already in the right theme. */
export async function loadAppearance() {
  try {
    current = await recall.invoke('appearance:get')
  } catch {
    // keep the defaults: the app must open even if this fails
  }
  apply()
}

/** Applies at once, then saves; the main process answers with what it stored. */
export async function setAppearance(patch: Partial<Appearance>) {
  current = { ...current, ...patch }
  apply()
  current = await recall.invoke('appearance:set', patch)
  apply()
}

/** Movement is off: by the switch in Ajustes or by Windows. For one-off checks in event handlers. */
export const reducedMotion = () => document.documentElement.dataset.motion === 'reduce'

/** Profile photos inside orbs are wanted. */
export const photosOn = () => current.fotos

const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

/** The saved choice; re-renders the caller when it (or the Windows setting it follows) changes. */
export function useAppearance(): Appearance {
  useSyncExternalStore(subscribe, () => version)
  return current
}

/** For effects that start motion (springs, loops): they restart when movement is turned on or off. */
export function useReducedMotion(): boolean {
  useSyncExternalStore(subscribe, () => version)
  return reducedMotion()
}
