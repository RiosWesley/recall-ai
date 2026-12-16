import { useMemo } from 'react'
import { data } from '../../fixtures/index.ts'
import { monthlyCounts, ribbonPath, TRACK_W } from './model'
import './DensityRibbon.css'

const baseCounts = monthlyCounts(data.messages)
const MAX = Math.max(...baseCounts)

interface Props {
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
export function DensityRibbon({ filtered, thickness = 34, className = '' }: Props) {
  const base = useMemo(() => ribbonPath(baseCounts, MAX, thickness), [thickness])
  const inner = useMemo(() => (filtered ? ribbonPath(filtered, MAX, thickness, 0) : ''), [filtered, thickness])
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
