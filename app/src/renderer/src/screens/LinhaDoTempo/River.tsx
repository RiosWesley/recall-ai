import { useMemo } from 'react'
import { tone } from '../../components/Orb/families'
import { MAX_ORB, ribbonPath, riverPath, type Axis, type Placed } from './model'
import { momentFamily } from './moments'
import './River.css'

const THICK = 56
const H = MAX_ORB * 1.3

interface Props {
  axis: Axis
  /** messages per month, whole archive: every ribbon is drawn on this scale */
  counts: number[]
  placed: Placed[]
  /** only moments the filter keeps swell the river and tint it */
  visible: Set<string>
  /** monthly counts for the current filter, or undefined when nothing is filtered */
  filtered?: number[]
}

/**
 * The axis as a river of glass: as thick as how much was said each month,
 * swelling into every moment that rests on it and taking that moment's colour
 * around it. Drawn once in track coordinates (moments never move); a filter
 * pours its own darker ribbon inside, on the same scale.
 */
export function River({ axis, counts, placed, visible, filtered }: Props) {
  const TRACK_W = axis.trackW
  const MAX = Math.max(1, ...counts)
  const { river, stops } = useMemo(() => {
    const beads = placed.filter((p) => !p.lifted && visible.has(p.moment.id)).map((p) => ({ x: p.x, r: p.size / 2, family: momentFamily(p.moment) }))
    const stops: { at: number; color: string; alpha: number }[] = [{ at: 0, color: tone('noir', 2), alpha: 0.6 }]
    for (const b of beads) {
      const reach = b.r * 2.6
      stops.push({ at: b.x - reach, color: tone('noir', 2), alpha: 0.6 }, { at: b.x, color: tone(b.family, 2), alpha: 1 }, { at: b.x + reach, color: tone('noir', 2), alpha: 0.6 })
    }
    // overlapping reaches: keep offsets in order, so neighbouring colours meet instead of jumping
    let last = 0
    for (const s of stops) last = s.at = Math.max(last, s.at)
    return { river: riverPath(axis, counts, MAX, THICK, beads), stops }
  }, [axis, counts, MAX, TRACK_W, placed, visible])
  const inner = useMemo(() => (filtered ? ribbonPath(axis, filtered, MAX, THICK, 0) : ''), [axis, filtered, MAX])
  return (
    <svg className={`river ${filtered ? 'is-filtered' : ''}`} width={TRACK_W} height={H} viewBox={`0 ${-H / 2} ${TRACK_W} ${H}`} aria-hidden>
      <defs>
        <linearGradient id="river-tint" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={TRACK_W} y2="0">
          {stops.map((s, i) => (
            <stop key={i} offset={s.at / TRACK_W} style={{ stopColor: s.color }} stopOpacity={s.alpha} />
          ))}
        </linearGradient>
      </defs>
      <path className="river__body" d={river.d} fill="url(#river-tint)" />
      <path className="river__shade" d={river.shade} />
      <path className="river__edge" d={river.edge} />
      {filtered && <path className="river__inner" d={inner} />}
    </svg>
  )
}
