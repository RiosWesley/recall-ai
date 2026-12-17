import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'

export interface View {
  x: number
  y: number
  k: number
}

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const MIN_K = 0.35
/** Past ~2.2x the 13px labels outgrow their orbs and crop at the stage edges. */
const MAX_K = 2.2
/** Past the limits zoom keeps moving with resistance, then springs back. */
const rubber = (k: number) => (k > MAX_K ? MAX_K + (k - MAX_K) * 0.25 : k < MIN_K ? MIN_K - (MIN_K - k) * 0.25 : k)
const clampK = (k: number) => Math.min(MAX_K, Math.max(MIN_K, k))
/** Apple's rubber-band: the further past the edge, the less the world follows. */
const band = (over: number, dim: number) => (over * dim * 0.55) / (dim + 0.55 * Math.abs(over))
const soft = (v: number, lo: number, hi: number, dim: number) => (v < lo ? lo - band(lo - v, dim) : v > hi ? hi + band(v - hi, dim) : v)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Direct manipulation for the graph: drag pans 1:1 with pointer capture,
 * release carries momentum (friction decay), wheel zooms around the cursor
 * with rubber-banding at the limits. `animated` tells the view when a CSS
 * transition is welcome (buttons, fit, spring-back) and when it must be off.
 */
/** `topInset`, `bottomInset`: px at the top and foot of the stage that something else holds (the highlights, the dock); fitting frames the people between them. */
export function usePanZoom(bounds: Bounds, padding = 40, rightInset = 0, limits: Bounds = bounds, topInset = 0, bottomInset = 0) {
  const ref = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 })
  const [animated, setAnimated] = useState(false)
  const [dragging, setDragging] = useState(false)
  const viewRef = useRef(view)
  viewRef.current = view
  const drag = useRef<{ id: number; px: number; py: number; vx: number; vy: number; t: number; velX: number; velY: number } | null>(null)
  const inertia = useRef(0)
  const springBack = useRef(0)

  const inset = useRef(rightInset)
  inset.current = rightInset

  const stopInertia = () => cancelAnimationFrame(inertia.current)

  /**
   * Pan range for a zoom level: the outermost orbs may travel in to just short of
   * the middle of the visible stage, so some people are always in view.
   */
  const range = useCallback(
    (k: number) => {
      const el = ref.current!
      const w = el.clientWidth - inset.current
      const h = el.clientHeight
      const mx = w * 0.45
      const my = h * 0.45
      return {
        w,
        h,
        x0: Math.min(mx - limits.maxX * k, w - mx - limits.minX * k),
        x1: Math.max(mx - limits.maxX * k, w - mx - limits.minX * k),
        y0: Math.min(my - limits.maxY * k, h - my - limits.minY * k),
        y1: Math.max(my - limits.maxY * k, h - my - limits.minY * k),
      }
    },
    [limits],
  )
  const clampView = useCallback(
    (v: View): View => {
      const r = range(v.k)
      return { k: v.k, x: clamp(v.x, r.x0, r.x1), y: clamp(v.y, r.y0, r.y1) }
    },
    [range],
  )
  const commit = (next: View, smooth: boolean) => {
    setAnimated(smooth)
    viewRef.current = next // readable by effects in the same commit
    setView(next)
  }

  /**
   * Frames every person and circle label. The fit button (smooth) frames them beside an open
   * sheet when that leaves room for a readable map; mount and resizes frame the whole stage.
   */
  const fit = useCallback((smooth = true) => {
    const el = ref.current
    if (!el) return
    stopInertia()
    const beside = el.clientWidth - inset.current
    const w = smooth && beside >= 520 ? beside : el.clientWidth
    const h = el.clientHeight - topInset - bottomInset
    const bw = bounds.maxX - bounds.minX
    const bh = bounds.maxY - bounds.minY
    const k = clampK(Math.min((w - padding * 2) / bw, (h - padding * 2) / bh, 1.15))
    commit({ k, x: w / 2 - ((bounds.minX + bounds.maxX) / 2) * k, y: topInset + h / 2 - ((bounds.minY + bounds.maxY) / 2) * k }, smooth)
  }, [bounds, padding, topInset, bottomInset])

  // first layout and container resizes snap (no transition), so FLIP sources stay true
  useLayoutEffect(() => fit(false), [fit])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let last = `${el.clientWidth}x${el.clientHeight}`
    // refit only on real size changes (the first callback would undo a pan made on mount)
    const ro = new ResizeObserver(() => {
      const now = `${el.clientWidth}x${el.clientHeight}`
      if (now !== last) fit(false)
      last = now
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fit])

  const zoomTo = useCallback((nextK: (k: number) => number, cx?: number, cy?: number, smooth = true) => {
    const el = ref.current
    if (!el) return
    const px = cx ?? el.clientWidth / 2
    const py = cy ?? el.clientHeight / 2
    const v = viewRef.current
    const k = nextK(v.k)
    const next = { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) }
    // gestures may overshoot (rubber-band); buttons and spring-backs land inside the limits
    commit(smooth ? clampView(next) : next, smooth)
  }, [clampView])

  /** Animated pan, e.g. to bring a selected person out from under the sheet. */
  const panBy = useCallback((dx: number, dy: number) => {
    stopInertia()
    const v = viewRef.current
    commit({ ...v, x: v.x + dx, y: v.y + dy }, true)
  }, [])

  const zoomBy = useCallback((factor: number) => zoomTo((k) => clampK(k * factor)), [zoomTo])

  const onWheel = (e: WheelEvent) => {
    stopInertia()
    const r = ref.current!.getBoundingClientRect()
    const cx = e.clientX - r.left
    const cy = e.clientY - r.top
    zoomTo((k) => rubber(k * Math.exp(-e.deltaY * 0.0015)), cx, cy, false)
    clearTimeout(springBack.current)
    springBack.current = window.setTimeout(() => {
      const v = viewRef.current
      const next = clampView({ ...v, k: clampK(v.k) })
      if (v.k !== clampK(v.k)) zoomTo(() => clampK(v.k), cx, cy, true)
      else if (next.x !== v.x || next.y !== v.y) commit(next, true)
    }, 140)
  }

  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button') || drag.current) return // ignore extra pointers
    stopInertia()
    const v = viewRef.current
    drag.current = { id: e.pointerId, px: e.clientX, py: e.clientY, vx: v.x, vy: v.y, t: e.timeStamp, velX: 0, velY: 0 }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setAnimated(false)
    setDragging(true)
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dt = Math.max(1, e.timeStamp - d.t)
    const v = viewRef.current
    const r = range(v.k)
    // 1:1 inside the limits, progressive resistance past them
    const nx = soft(d.vx + e.clientX - d.px, r.x0, r.x1, r.w * 0.4)
    const ny = soft(d.vy + e.clientY - d.py, r.y0, r.y1, r.h * 0.4)
    d.velX = (nx - v.x) / dt
    d.velY = (ny - v.y) / dt
    d.t = e.timeStamp
    commit({ ...v, x: nx, y: ny }, false)
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    setDragging(false)
    const home = clampView(viewRef.current)
    // released past a limit: spring back instead of carrying momentum further out
    if (home.x !== viewRef.current.x || home.y !== viewRef.current.y) return commit(home, true)
    if (reduced()) return
    // momentum: carry release velocity, decay with friction, stop softly at the limits
    let vx = d.velX * 16
    let vy = d.velY * 16
    const step = () => {
      vx *= 0.92
      vy *= 0.92
      if (Math.abs(vx) + Math.abs(vy) < 0.3) return
      const v = viewRef.current
      const next = { ...v, x: v.x + vx, y: v.y + vy }
      const inside = clampView(next)
      if (inside.x !== next.x || inside.y !== next.y) return commit(inside, true)
      commit(next, false)
      inertia.current = requestAnimationFrame(step)
    }
    inertia.current = requestAnimationFrame(step)
  }

  useEffect(() => () => {
    stopInertia()
    clearTimeout(springBack.current)
  }, [])

  return {
    ref,
    view,
    viewRef,
    animated,
    dragging,
    fit,
    zoomBy,
    panBy,
    handlers: { onWheel, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  }
}
