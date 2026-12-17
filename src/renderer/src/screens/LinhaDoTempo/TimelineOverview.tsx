import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Axis, Placed } from './model'
import { DensityRibbon } from './DensityRibbon'
import type { useScrub } from './useScrub'
import './TimelineOverview.css'

const shortMonths = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.']

interface Props {
  axis: Axis
  counts: number[]
  scrub: ReturnType<typeof useScrub>
  placed: Placed[]
  visible: Set<string>
  filteredCounts?: number[]
}

/**
 * All three years at once. The window is the part the axis shows; drag it to
 * travel 1:1 (in overview scale), click anywhere to jump there.
 */
export function TimelineOverview({ axis, counts, scrub, placed, visible, filteredCounts }: Props) {
  const { trackW: TRACK_W, years: YEARS, yearX } = axis
  const monthLabel = (x: number) => {
    const m = axis.monthAt(x)
    return `${shortMonths[m.month]} ${m.year}`
  }
  const { offset, viewW, scrollTo } = scrub
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; px: number; ox: number } | null>(null)
  const pct = (x: number) => `${(x / TRACK_W) * 100}%`
  const ratio = () => TRACK_W / (box.current?.clientWidth || 1)

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    const r = box.current!.getBoundingClientRect()
    if (!(e.target as HTMLElement).closest('.overview__window')) {
      // jump: centre the clicked time, then keep dragging from there
      const x = (e.clientX - r.left) * ratio()
      scrollTo(viewW / 2 - x, false)
      drag.current = { id: e.pointerId, px: e.clientX, ox: viewW / 2 - x }
    } else {
      drag.current = { id: e.pointerId, px: e.clientX, ox: offset }
    }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    scrollTo(d.ox - (e.clientX - d.px) * ratio(), false)
  }
  const onPointerUp = (e: PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? axis.monthW * 12 : axis.monthW
    if (e.key === 'ArrowLeft') scrollTo(offset + step)
    else if (e.key === 'ArrowRight') scrollTo(offset - step)
    else if (e.key === 'Home') scrollTo(0)
    else if (e.key === 'End') scrollTo(-TRACK_W)
    else return
    e.preventDefault()
  }

  const windowStyle = { left: pct(-offset), width: pct(viewW) } as CSSProperties
  return (
    <div className="overview">
      <div
        ref={box}
        className="overview__box"
        role="slider"
        tabIndex={0}
        aria-label="Período visível"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, TRACK_W - viewW)}
        aria-valuenow={Math.round(-offset)}
        aria-valuetext={`${monthLabel(48 - offset)} a ${monthLabel(viewW - offset - 48)}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <DensityRibbon axis={axis} counts={counts} className="overview__ribbon" filtered={filteredCounts} thickness={22} />
        {placed.map((p) => (
          <span key={p.moment.id} className={`overview__dot ${visible.has(p.moment.id) ? '' : 'is-muted'}`} style={{ left: pct(p.x) }} />
        ))}
        <span className="overview__window" style={windowStyle} />
      </div>
      <div className="overview__years" aria-hidden>
        {YEARS.map((y) => (
          <span key={y} style={{ left: pct(yearX(y)) }}>
            {y}
          </span>
        ))}
      </div>
    </div>
  )
}
