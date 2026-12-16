import type { CSSProperties } from 'react'
import { AXIS_MONTHS, monthOf } from '../model/chats'
import { formatSpan } from '../model/format'
import { plural } from '../../../lib/format'
import './ActivityStrip.css'

interface Props {
  months: Map<string, number>
  first: string
  last: string
  /** busiest month across the visible rows, so heights compare between rows */
  peak: number
}

/** Rhythm over time on the shared axis: one tick per month, a faint span from first to last message. */
export function ActivityStrip({ months, first, last, peak }: Props) {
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
      {AXIS_MONTHS.map((m, i) => {
        const n = months.get(m)
        if (!n) return null
        return <span key={m} className="strip__bar" style={{ gridColumn: i + 1, '--h': n / peak } as CSSProperties} />
      })}
    </span>
  )
}
