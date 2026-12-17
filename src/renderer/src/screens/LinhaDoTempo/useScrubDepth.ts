import { useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../../lib/appearance'

/**
 * Depth while scrubbing: the drag's velocity (px per frame, smoothed) is written
 * to `--v` on the strip, and each moment shifts by it times its own `--depth`, so
 * near (large) orbs lead the motion and far ones trail, then all settle onto
 * their exact day once time stops moving. Animated jumps carry no depth.
 * Writes straight to the DOM, runs only while moving; off under reduced motion.
 */
export function useScrubDepth(strip: RefObject<HTMLElement | null>, offset: number, animated: boolean) {
  const s = useRef({ last: offset, push: 0, v: 0, frame: 0 })

  useEffect(() => {
    const st = s.current
    const delta = offset - st.last
    st.last = offset
    if (animated || reducedMotion()) return
    st.push = Math.max(-28, Math.min(28, delta))
    const step = () => {
      st.v += (st.push - st.v) * 0.22
      st.push *= 0.7 // no new frame of drag: the push fades and the orbs come home
      strip.current?.style.setProperty('--v', st.v.toFixed(2))
      st.frame = Math.abs(st.v) + Math.abs(st.push) > 0.02 ? requestAnimationFrame(step) : 0
      if (!st.frame) strip.current?.style.setProperty('--v', '0')
    }
    if (!st.frame) st.frame = requestAnimationFrame(step)
  }, [offset, animated, strip])

  useEffect(() => () => cancelAnimationFrame(s.current.frame), [])
}
