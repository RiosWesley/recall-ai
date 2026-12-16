import { useRef, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react'
import { LABEL_W, MAX_ORB, type Axis, type Placed } from './model'
import { River } from './River'
import { useScrubDepth } from './useScrubDepth'
import { TimeRuler } from './TimeRuler'
import { MomentNode } from './MomentNode'
import type { useScrub } from './useScrub'
import './TimelineTrack.css'

interface Props {
  axis: Axis
  counts: number[]
  scrub: ReturnType<typeof useScrub>
  placed: Placed[]
  visible: Set<string>
  selectedId?: string
  filteredCounts?: number[]
  /** width hidden under the moment sheet, so focus keeps moments in the open part */
  rightInset: number
  onOpen: (id: string, orb: Element | null) => void
  children?: ReactNode
}

/** Width of the track's edge fade (the mask in TimelineTrack.css). */
const EDGE = 72

/**
 * Labels near a view edge slide inward, like map labels, as far as their neighbours and
 * their own orb allow, to clear the edge fade. One that would still be cut by the edge fades out.
 */
function labelFit(p: Placed, sx: number, room: number) {
  const half = LABEL_W / 2
  const max = half - p.size / 2 // the label never leaves its orb
  const left = sx - half
  const right = sx + half
  if (left < EDGE) {
    const shift = Math.min(EDGE - left, max, Math.max(0, p.room.right))
    return { shift, clipped: left + shift < 0 }
  }
  if (right > room - EDGE) {
    const shift = Math.min(right - (room - EDGE), max, Math.max(0, p.room.left))
    return { shift: -shift, clipped: right - shift > room }
  }
  return { shift: 0, clipped: false }
}

/** The axis itself: a draggable strip of time with moments resting on the river of messages. */
export function TimelineTrack({ axis, counts, scrub, placed, visible, selectedId, filteredCounts, rightInset, onOpen, children }: Props) {
  const TRACK_W = axis.trackW
  const { ref, offset, animated, dragging, handlers, viewW, scrollTo } = scrub
  const strip = useRef<HTMLDivElement>(null)
  useScrubDepth(strip, offset, animated)

  // keep whatever receives focus inside the visible part of the axis
  const onFocus = (e: FocusEvent) => {
    const id = (e.target as HTMLElement).dataset.moment
    const p = placed.find((q) => q.moment.id === id)
    if (!p) return
    const sx = p.x + offset
    const room = viewW - rightInset
    if (sx < 120 || sx > room - 120) scrollTo(room / 2 - p.x)
  }

  // arrows step between the moments that are showing
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const list = placed.filter((p) => visible.has(p.moment.id))
    const current = (document.activeElement as HTMLElement | null)?.dataset.moment
    let i = list.findIndex((p) => p.moment.id === current)
    if (i === -1) {
      // nothing focused yet: start from the middle of the view
      const mid = viewW / 2 - offset
      i = list.findIndex((p) => p.x >= mid) - (e.key === 'ArrowRight' ? 1 : 0)
    }
    const next = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]
    if (!next) return
    e.preventDefault()
    // far moments are not in the DOM: bring the next one into view first
    const focus = () => ref.current?.querySelector<HTMLElement>(`[data-moment="${next.moment.id}"]`)?.focus()
    if (ref.current?.querySelector(`[data-moment="${next.moment.id}"]`)) focus()
    else (scrollTo((viewW - rightInset) / 2 - next.x), requestAnimationFrame(focus))
  }

  // ponytail: only moments within a screen of the view are drawn; years of events stay light
  const near = (p: Placed) => p.x + offset > -viewW - MAX_ORB && p.x + offset < viewW * 2 + MAX_ORB
  const style = {
    width: TRACK_W,
    transform: `translate3d(${offset}px, 0, 0)`,
    transition: animated ? 'transform var(--dur-3) var(--ease-out)' : 'none',
  } as CSSProperties

  return (
    <div
      ref={ref}
      className={`track ${dragging ? 'is-dragging' : ''}`}
      role="group"
      aria-label="Linha do tempo. Arraste para andar no tempo; use as setas para ir de um momento a outro."
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      {...handlers}
    >
      <div className="track__strip" style={style} ref={strip}>
        <TimeRuler axis={axis} />
        <div className="track__ribbon">
          <River axis={axis} counts={counts} placed={placed} visible={visible} filtered={filteredCounts} />
        </div>
        {placed.filter(near).map((p) => (
          <MomentNode
            key={p.moment.id}
            placed={p}
            label={labelFit(p, p.x + offset, viewW - rightInset)}
            muted={!visible.has(p.moment.id)}
            selected={p.moment.id === selectedId}
            onOpen={onOpen}
          />
        ))}
      </div>
      {children}
    </div>
  )
}
