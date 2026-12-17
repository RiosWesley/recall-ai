import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject, type WheelEvent } from 'react'

interface Anchor {
  /** 0..1 along the navigator (time) */
  p: number
  /** scrollTop that centres that moment in the stream */
  s: number
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Piecewise-linear map between two monotonic series. */
function lerp(list: Anchor[], v: number, from: 'p' | 's', to: 'p' | 's') {
  if (list.length < 2) return 0
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1]
    const b = list[i]
    if (v <= b[from]) {
      const span = b[from] - a[from]
      return span <= 0 ? b[to] : a[to] + ((v - a[from]) / span) * (b[to] - a[to])
    }
  }
  return list.at(-1)![to]
}

/**
 * Time scrubbing for the reader. The navigator is time, the stream is space;
 * anchors (rows marked data-anchor="<iso>") tie the two. Dragging moves the
 * stream 1:1 with pointer capture; release keeps momentum (friction decay);
 * a click glides there. Reduced motion: no glide, no momentum.
 */
export function useTimeScrub(scroller: RefObject<HTMLDivElement | null>, posOf: (iso: string) => number, layoutVersion: number) {
  const track = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const anchors = useRef<Anchor[]>([])
  const pos = useRef(0)
  const drag = useRef<{ id: number; y0: number; moved: boolean; lastP: number; lastT: number; v: number } | null>(null)
  const inertia = useRef(0)
  const [p, setP] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)

  const paint = useCallback((v: number) => {
    pos.current = v
    if (head.current) head.current.style.transform = `translateY(${v * (track.current?.clientHeight ?? 0)}px)`
    setP(v)
  }, [])

  const build = useCallback(() => {
    const box = scroller.current
    if (!box) return
    const origin = box.getBoundingClientRect().top - box.scrollTop
    const max = box.scrollHeight - box.clientHeight
    const list: Anchor[] = [{ p: 0, s: 0 }]
    box.querySelectorAll<HTMLElement>('[data-anchor]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const prev = list.at(-1)!
      const s = Math.min(max, Math.max(prev.s, r.top - origin + r.height / 2 - box.clientHeight / 2))
      list.push({ p: Math.max(prev.p, posOf(el.dataset.anchor!)), s })
    })
    list.push({ p: 1, s: max })
    anchors.current = list
    if (!drag.current) paint(lerp(list, box.scrollTop, 's', 'p'))
  }, [scroller, posOf, paint])

  useEffect(build, [build, layoutVersion])

  useEffect(() => {
    const box = scroller.current
    if (!box) return
    const onScroll = () => {
      if (!drag.current?.moved && !inertia.current) paint(lerp(anchors.current, box.scrollTop, 's', 'p'))
    }
    const ro = new ResizeObserver(build)
    ro.observe(box)
    if (track.current) ro.observe(track.current)
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      ro.disconnect()
      box.removeEventListener('scroll', onScroll)
    }
  }, [scroller, build, paint])

  const stop = () => {
    cancelAnimationFrame(inertia.current)
    inertia.current = 0
  }
  useEffect(() => stop, [])

  const set = (v: number) => {
    const box = scroller.current
    if (!box) return
    box.scrollTop = lerp(anchors.current, v, 'p', 's')
    paint(v)
  }

  /** Glide (or jump, under reduced motion) to a moment. */
  const jump = useCallback(
    (v: number, smooth = true) => {
      stop()
      scroller.current?.scrollTo({ top: lerp(anchors.current, clamp01(v), 'p', 's'), behavior: smooth && !reduced() ? 'smooth' : 'auto' })
    },
    [scroller],
  )

  const pFromY = (y: number) => {
    const r = track.current!.getBoundingClientRect()
    return clamp01((y - r.top) / r.height)
  }

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || drag.current) return // one pointer at a time
      stop()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = { id: e.pointerId, y0: e.clientY, moved: false, lastP: pos.current, lastT: e.timeStamp, v: 0 }
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current
      if (!d) {
        setHover(pFromY(e.clientY))
        return
      }
      if (e.pointerId !== d.id) return
      if (!d.moved && Math.abs(e.clientY - d.y0) < 3) return
      if (!d.moved) {
        d.moved = true
        setDragging(true)
        setHover(null)
      }
      const v = pFromY(e.clientY)
      const dt = Math.max(1, e.timeStamp - d.lastT)
      d.v = (v - d.lastP) / dt
      d.lastP = v
      d.lastT = e.timeStamp
      set(v)
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current
      if (!d || e.pointerId !== d.id) return
      drag.current = null
      setDragging(false)
      if (!d.moved) {
        jump(pFromY(e.clientY))
        return
      }
      // released mid-motion: carry the velocity, decay with friction
      if (reduced() || e.timeStamp - d.lastT > 80) return
      let v = d.v * 16
      const step = () => {
        v *= 0.92
        const next = clamp01(pos.current + v)
        set(next)
        if (Math.abs(v) < 0.0004 || next === 0 || next === 1) {
          inertia.current = 0
          return
        }
        inertia.current = requestAnimationFrame(step)
      }
      inertia.current = requestAnimationFrame(step)
    },
    onPointerLeave: () => setHover(null),
    onWheel: (e: WheelEvent<HTMLDivElement>) => {
      stop()
      scroller.current?.scrollBy({ top: e.deltaY })
    },
  }
  return { track, head, p, hover, dragging, jump, handlers: { ...handlers, onPointerCancel: handlers.onPointerUp } }
}
