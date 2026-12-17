import { monthOf } from '../model/chats'
import { formatSpan } from '../model/format'
import { plural } from '../../../lib/format'
import { tone, type Family } from '../../../components/Orb/families'
import './ActivityStrip.css'

interface Props {
  months: Map<string, number>
  first: string
  last: string
  /** busiest month across the visible rows, so heights compare between rows */
  peak: number
  family: Family
  /** the list's shared months */
  axis: string[]
}

const W = 10 // per month, in viewBox units
const H = 40

/** Mirrored ribbon around the middle line, as thick as each month's messages, smooth between months. */
function riverPath(counts: number[], peak: number) {
  const pts = counts.map((n, i) => [i * W + W / 2, n ? 1.2 + (n / peak) * (H / 2 - 2) : 0] as const)
  const edge = (sign: 1 | -1, list: readonly (readonly [number, number])[]) =>
    list.slice(1).map(([x, h], i) => {
      const [x0, h0] = list[i]
      const mx = (x0 + x) / 2
      return ` C ${mx} ${H / 2 + sign * h0}, ${mx} ${H / 2 + sign * h}, ${x} ${H / 2 + sign * h}`
    }).join('')
  const back = [...pts].reverse()
  return `M ${pts[0][0]} ${H / 2 - pts[0][1]}${edge(-1, pts)} L ${back[0][0]} ${H / 2 + back[0][1]}${edge(1, back)} Z`
}

/**
 * Rhythm over time on the shared axis, as a river in the conversation's own
 * colour: as thick as each month's messages, a faint thread from first to last.
 */
export function ActivityStrip({ months, first, last, peak, family, axis: AXIS_MONTHS }: Props) {
  const total = [...months.values()].reduce((a, b) => a + b, 0)
  const active = months.size
  const start = AXIS_MONTHS.indexOf(monthOf(first)) + 1
  const end = AXIS_MONTHS.indexOf(monthOf(last)) + 2
  return (
    <span
      className="strip"
      role="img"
      aria-label={`${plural(total, 'mensagem', 'mensagens')} em ${plural(active, 'mês', 'meses')}, de ${formatSpan(first, last)}`}
      style={{ gridTemplateColumns: `repeat(${AXIS_MONTHS.length}, 1fr)` }}
    >
      {AXIS_MONTHS.map((m, i) => (
        <span key={m} className={`strip__cell ${m.endsWith('-01') && i > 0 ? 'is-year' : ''}`} />
      ))}
      <span className="strip__span" style={{ gridColumn: `${start} / ${end}` }} />
      <svg className="strip__river" viewBox={`0 0 ${AXIS_MONTHS.length * W} ${H}`} preserveAspectRatio="none" aria-hidden>
        <path d={riverPath(AXIS_MONTHS.map((m) => months.get(m) ?? 0), peak)} style={{ fill: tone(family, 2), stroke: tone(family, 3) }} />
      </svg>
    </span>
  )
}
