import type { PersonStats as Stats } from '../../../fixtures/derive.ts'
import { formatMonth, formatRelative } from '../../../lib/format'
import './PersonStats.css'

/** Four flat numbers. Values come from the person's messages, not stored counters. */
export function PersonStats({ stats }: { stats: Stats }) {
  const items = [
    { label: 'Mensagens', value: String(stats.sent) },
    { label: 'Conversas', value: String(stats.sharedChatIds.length) },
    { label: 'Desde', value: stats.first ? formatMonth(stats.first) : 'sem registro' },
    { label: 'Última', value: stats.last ? formatRelative(stats.last) : 'sem registro' },
  ]
  return (
    <dl className="pstats">
      {items.map((i) => (
        <div key={i.label}>
          <dt>{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  )
}
