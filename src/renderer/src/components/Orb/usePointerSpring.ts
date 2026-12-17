import { useCallback, useEffect, useRef, type PointerEvent } from 'react'
import { useReducedMotion } from '../../lib/appearance'

/**
 * Spring-smoothed pointer position (-0.5..0.5) written to --mx/--my on one
 * element. Critically damped, so it eases toward the pointer without wobble.
 * Disabled entirely under reduced motion.
 */
export function usePointerSpring(enabled: boolean) {
  const el = useRef<HTMLElement | null>(null)
  const target = useRef({ x: 0, y: 0 })
  const state = useRef({ x: 0, y: 0, vx: 0, vy: 0 })
  const frame = useRef(0)

  const step = useCallback(() => {
    const s = state.current
    const t = target.current
    const k = 0.09 // stiffness per frame
    const d = 2 * Math.sqrt(k) // critical damping
    s.vx += (t.x - s.x) * k - s.vx * d
    s.vy += (t.y - s.y) * k - s.vy * d
    s.x += s.vx
    s.y += s.vy
    el.current?.style.setProperty('--mx', s.x.toFixed(4))
    el.current?.style.setProperty('--my', s.y.toFixed(4))
    const moving = Math.abs(t.x - s.x) + Math.abs(t.y - s.y) + Math.abs(s.vx) + Math.abs(s.vy) > 0.0005
    frame.current = moving ? requestAnimationFrame(step) : 0
  }, [])

  const kick = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(step)
  }, [step])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const reduce = useReducedMotion()
  const active = enabled && !reduce
  return {
    ref: (node: HTMLElement | null) => {
      el.current = node
    },
    onPointerMove: active
      ? (e: PointerEvent<HTMLElement>) => {
          const r = e.currentTarget.getBoundingClientRect()
          target.current = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 }
          kick()
        }
      : undefined,
    onPointerLeave: active
      ? () => {
          target.current = { x: 0, y: 0 }
          kick()
        }
      : undefined,
  }
}
