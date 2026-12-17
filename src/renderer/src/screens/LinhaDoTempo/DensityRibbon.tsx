import { useMemo } from 'react'
import { ribbonPath, type Axis } from './model'
import './DensityRibbon.css'

interface Props {
  axis: Axis
  /** messages per month, whole archive */
  counts: number[]
  /** monthly counts for the current filter, or undefined when nothing is filtered */
  filtered?: number[]
  /** full thickness of the busiest month, px */
  thickness?: number
  className?: string
}

/**
 * The line moments are threaded on. Its thickness is how much was said each
 * month, so busy and quiet stretches read at a glance. A filter pours its own
 * darker ribbon inside the full one, on the same scale.
 */
export function DensityRibbon({ axis, counts, filtered, thickness = 34, className = '' }: Props) {
  const MAX = Math.max(1, ...counts)
  const TRACK_W = axis.trackW
  const base = useMemo(() => ribbonPath(axis, counts, MAX, thickness), [axis, counts, MAX, thickness])
  const inner = useMemo(() => (filtered ? ribbonPath(axis, filtered, MAX, thickness, 0) : ''), [axis, filtered, MAX, thickness])
  const h = thickness + 4
  return (
    <svg
      className={`ribbon ${filtered ? 'is-filtered' : ''} ${className}`}
      width={TRACK_W}
      height={h}
      viewBox={`0 ${-h / 2} ${TRACK_W} ${h}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path className="ribbon__base" d={base} />
      {filtered && <path className="ribbon__inner" d={inner} />}
    </svg>
  )
}
