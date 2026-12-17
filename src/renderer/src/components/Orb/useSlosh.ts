import { useCallback, useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { reducedMotion } from '../../lib/appearance'

/**
 * Pointer velocity across the host tips the liquid, which then rocks back on an
 * underdamped spring, like a glass nudged on a table. Writes `rotate` straight
 * to the element; the loop runs only until it settles. Off under reduced motion.
 */
export function useSlosh(el: RefObject<HTMLElement | null>) {
  const s = useRef({ a: 0, v: 0, lastX: 0, lastT: 0, frame: 0 })

  const step = useCallback(() => {
    const st = s.current
    // stiffness and damping per frame: about two visible rocks, then still
    st.v += -st.a * 0.06 - st.v * 0.09
    st.a += st.v
    if (el.current) el.current.style.rotate = `${st.a.toFixed(2)}deg`
    st.frame = Math.abs(st.a) + Math.abs(st.v) > 0.02 ? requestAnimationFrame(step) : 0
    if (!st.frame && el.current) el.current.style.rotate = ''
  }, [el])

  useEffect(() => () => cancelAnimationFrame(s.current.frame), [])

  return useCallback(
    (e: PointerEvent) => {
      if (reducedMotion()) return
      const st = s.current
      const dt = e.timeStamp - st.lastT
      if (dt > 0 && dt < 100) {
        // the surface lags the push: moving right tips the liquid up on the left
        st.v += Math.max(-1.2, Math.min(1.2, ((e.clientX - st.lastX) / dt) * -0.5))
        st.v = Math.max(-3, Math.min(3, st.v))
      }
      st.lastX = e.clientX
      st.lastT = e.timeStamp
      if (!st.frame) st.frame = requestAnimationFrame(step)
    },
    [step],
  )
}
