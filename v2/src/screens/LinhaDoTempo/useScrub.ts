import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * One-dimensional direct manipulation for the time axis. Drag moves time 1:1
 * with pointer capture; release keeps momentum (friction decay); past either
 * end it rubber-bands and springs back. `animated` tells the track when a CSS
 * transition is welcome (year jumps, spring-back) and when it must be off.
 * Offset is the track's translateX, so it runs from 0 down to -(trackW - viewW).
 */
export function useScrub(trackW: number, initial: (viewW: number) => number, endInset = 0) {
  const ref = useRef<HTMLDivElement>(null)
  const [viewW, setViewW] = useState(0)
  const [offset, setOffset] = useState(0)
  const [animated, setAnimated] = useState(false)
  const [dragging, setDragging] = useState(false)
  const offsetRef = useRef(offset)
  offsetRef.current = offset
  const drag = useRef<{ id: number; px: number; ox: number; t: number; vel: number; moved: boolean } | null>(null)
  const inertia = useRef(0)
  const settle = useRef(0)
  const initialRef = useRef(initial)

  // endInset: room the axis may travel past its end, e.g. so the last moment can sit beside a sheet
  const min = Math.min(0, viewW - endInset - trackW)
  const bounds = useRef({ min })
  bounds.current.min = min
  const clamp = (x: number) => Math.min(0, Math.max(bounds.current.min, x))
  const rubber = (x: number) => {
    const c = clamp(x)
    return c + (x - c) * 0.3
  }

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const w = el.clientWidth
    setViewW(w)
    bounds.current.min = Math.min(0, w - endInset - trackW)
    setOffset(clamp(initialRef.current(w)))
    const ro = new ResizeObserver(() => setViewW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // when the extra room goes away (sheet closed), glide back inside the axis
  useEffect(() => {
    const c = clamp(offsetRef.current)
    if (c !== offsetRef.current) {
      setAnimated(!reduced())
      setOffset(c)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endInset, viewW])

  const stop = () => {
    cancelAnimationFrame(inertia.current)
    clearTimeout(settle.current)
  }

  /** Animated jump (year chips, opening a moment, keyboard focus). */
  const scrollTo = useCallback((x: number, smooth = true) => {
    stop()
    setAnimated(smooth && !reduced())
    setOffset(Math.min(0, Math.max(bounds.current.min, x)))
  }, [])

  const springBack = () => {
    const c = clamp(offsetRef.current)
    if (c !== offsetRef.current) {
      setAnimated(true)
      setOffset(c)
    }
  }

  const onWheel = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (!delta) return
    stop()
    setAnimated(false)
    setOffset((o) => rubber(o - delta))
    settle.current = window.setTimeout(springBack, 140)
  }

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag.current) return // one pointer at a time
    stop()
    drag.current = { id: e.pointerId, px: e.clientX, ox: offsetRef.current, t: e.timeStamp, vel: 0, moved: false }
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = e.clientX - d.px
    // a click on an orb stays a click until the pointer really travels
    if (!d.moved) {
      if (Math.abs(dx) < 4) return
      d.moved = true
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      setAnimated(false)
      setDragging(true)
    }
    const next = rubber(d.ox + dx)
    const dt = Math.max(1, e.timeStamp - d.t)
    d.vel = (next - offsetRef.current) / dt
    d.t = e.timeStamp
    offsetRef.current = next
    setOffset(next)
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    if (!d.moved) return
    setDragging(false)
    // swallow the click that ends a drag so the orb under the pointer does not open
    const swallow = (ev: Event) => ev.stopPropagation()
    window.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
    if (reduced()) return springBack()
    let v = d.vel * 16
    const step = () => {
      const o = offsetRef.current
      const out = o !== clamp(o)
      v *= out ? 0.55 : 0.93
      if (Math.abs(v) < 0.4) return springBack()
      offsetRef.current = o + v
      setOffset(o + v)
      inertia.current = requestAnimationFrame(step)
    }
    inertia.current = requestAnimationFrame(step)
  }

  useEffect(() => () => stop(), [])

  return {
    ref,
    viewW,
    offset,
    animated,
    dragging,
    scrollTo,
    handlers: { onWheel, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  }
}
