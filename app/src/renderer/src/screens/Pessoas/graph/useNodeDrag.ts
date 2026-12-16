import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react'
import type { Bounds, View } from './usePanZoom'

export type Offsets = Record<string, { x: number; y: number }>

/** Movement under this many screen px is still a click. */
const SLOP = 6
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Drag a person orb: tracks the pointer 1:1 (pointer capture, offset from where
 * it was grabbed), and on release a spring seeded with the release velocity
 * carries it a little further and settles (damping 0.8: a drag applied force,
 * so a slight settle is earned). The orb stays where it lands for the session.
 * A press that moves less than SLOP stays a click.
 */
export function useNodeDrag(
  viewRef: RefObject<View>,
  home: Map<string, { x: number; y: number }>,
  bounds: Bounds,
  /** moves a landing spot (world coords) clear of other orbs */
  clear: (id: string, x: number, y: number) => { x: number; y: number },
) {
  const [offsets, setOffsets] = useState<Offsets>({})
  const [draggingId, setDraggingId] = useState<string>()
  const offsetsRef = useRef(offsets)
  offsetsRef.current = offsets
  const g = useRef<{ id: string; pointer: number; sx: number; sy: number; ox: number; oy: number; moved: boolean; vx: number; vy: number; t: number; lx: number; ly: number } | null>(null)
  const swallowClick = useRef(false)
  const frame = useRef(0)

  const put = (id: string, x: number, y: number) => setOffsets((o) => ({ ...o, [id]: { x, y } }))

  const onPointerDown = useCallback((id: string, e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || g.current) return
    cancelAnimationFrame(frame.current)
    swallowClick.current = false
    const o = offsetsRef.current[id] ?? { x: 0, y: 0 }
    g.current = { id, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, ox: o.x, oy: o.y, moved: false, vx: 0, vy: 0, t: e.timeStamp, lx: o.x, ly: o.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }, [])

  const onPointerMove = useCallback((e: PointerEvent<HTMLElement>) => {
    const d = g.current
    if (!d || e.pointerId !== d.pointer) return
    const sx = e.clientX - d.sx
    const sy = e.clientY - d.sy
    if (!d.moved) {
      if (Math.hypot(sx, sy) < SLOP) return
      d.moved = true
      setDraggingId(d.id)
    }
    const k = viewRef.current.k
    const x = d.ox + sx / k
    const y = d.oy + sy / k
    const dt = Math.max(1, e.timeStamp - d.t)
    // light smoothing of velocity (world px per ms) so one jittery event does not decide the throw
    d.vx = d.vx * 0.3 + ((x - d.lx) / dt) * 0.7
    d.vy = d.vy * 0.3 + ((y - d.ly) / dt) * 0.7
    d.lx = x
    d.ly = y
    d.t = e.timeStamp
    put(d.id, x, y)
  }, [viewRef])

  const onPointerUp = useCallback((e: PointerEvent<HTMLElement>) => {
    const d = g.current
    if (!d || e.pointerId !== d.pointer) return
    g.current = null
    if (!d.moved) return
    swallowClick.current = true
    setDraggingId(undefined)
    if (reduced() || e.type === 'pointercancel') return
    // project where the throw is heading (Apple's decay projection, snappy rate), keep it on the map
    const proj = (v: number) => (v * 0.99) / (1 - 0.99) // v in px/ms, so (v·1000/1000)·d/(1−d)
    const base = home.get(d.id) ?? { x: 0, y: 0 }
    const land = clear(
      d.id,
      Math.min(bounds.maxX, Math.max(bounds.minX, base.x + d.lx + proj(d.vx))),
      Math.min(bounds.maxY, Math.max(bounds.minY, base.y + d.ly + proj(d.vy))),
    )
    const tx = land.x - base.x
    const ty = land.y - base.y
    // per-axis spring, damping ratio 0.8, response 0.35s, seeded with the release velocity
    const response = 0.35
    const stiff = (2 * Math.PI / response) ** 2
    const damp = (4 * Math.PI * 0.8) / response
    const s = { x: d.lx, y: d.ly, vx: d.vx * 1000, vy: d.vy * 1000 }
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000)
      last = now
      s.vx += (stiff * (tx - s.x) - damp * s.vx) * dt
      s.vy += (stiff * (ty - s.y) - damp * s.vy) * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      const done = Math.abs(tx - s.x) + Math.abs(ty - s.y) < 0.1 && Math.abs(s.vx) + Math.abs(s.vy) < 5
      put(d.id, done ? tx : s.x, done ? ty : s.y)
      if (!done) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }, [home, bounds, clear])

  /** True once after a drag, so the click that follows pointerup does not open the person. */
  const consumeClick = useCallback(() => {
    const was = swallowClick.current
    swallowClick.current = false
    return was
  }, [])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // stable, so memoised graph nodes do not re-render on every frame of someone else's drag
  const handlers = useMemo(() => ({ onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }), [onPointerDown, onPointerMove, onPointerUp])
  return { offsets, draggingId, consumeClick, handlers }
}
