import { useCallback, useEffect, useRef, useState } from 'react'

export type Phase = 'lendo' | 'escrevendo' | 'pronta'

/** Sources land first, then the text writes itself in. Long enough to read as work, short enough to wait for. */
const READ_MS = 700
const WRITE_MS = 1100

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface State {
  key: string
  phase: Phase
  progress: number
}

/**
 * Mock of an answer arriving. Only a question asked now streams; saved answers
 * and deep links open finished. Skippable, and off under reduced motion.
 */
export function useAnswerStream(key: string, stream: boolean, writes: boolean) {
  const live = stream && !reduced()
  const [state, setState] = useState<State>({ key, phase: live ? 'lendo' : 'pronta', progress: live ? 0 : 1 })
  const raf = useRef(0)

  useEffect(() => {
    if (!live) return setState({ key, phase: 'pronta', progress: 1 })
    const t0 = performance.now()
    const tick = (now: number) => {
      const t = now - t0
      // counts and refusals are not written by the model: they land after the read
      if (t >= READ_MS + (writes ? WRITE_MS : 0)) return setState({ key, phase: 'pronta', progress: 1 })
      setState(t < READ_MS ? { key, phase: 'lendo', progress: 0 } : { key, phase: 'escrevendo', progress: (t - READ_MS) / WRITE_MS })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [key, live, writes])

  const skip = useCallback(() => {
    cancelAnimationFrame(raf.current)
    setState({ key, phase: 'pronta', progress: 1 })
  }, [key])

  // a new key shows its first phase from the first frame, so nothing flashes finished
  const current = state.key === key ? state : { phase: (live ? 'lendo' : 'pronta') as Phase, progress: live ? 0 : 1 }
  return { phase: current.phase, progress: current.progress, skip }
}
