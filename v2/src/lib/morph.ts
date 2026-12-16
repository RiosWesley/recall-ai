import { flushSync } from 'react-dom'

/**
 * Runs a state update as a View Transition: elements sharing a
 * `view-transition-name` flow into each other. Use only for short shape morphs
 * of one element (the Ctrl+K bead -> palette, 140ms). View transitions swallow
 * clicks while running, so never use them for navigation; use lib/flip.ts for
 * reversible shared-element morphs. Instant under reduced motion.
 */
export function morph(update: () => void) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || !document.startViewTransition) {
    update()
    return
  }
  document.startViewTransition(() => flushSync(update))
}
