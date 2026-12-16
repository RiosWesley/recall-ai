import type { UiPerson } from '../../../../../shared/api.ts'
import { formatMonth, formatRelative } from '../../../lib/format'
import './PersonStats.css'

/** Four flat numbers, counted from the person's messages in every chat they were joined across. */
export function PersonStats({ person }: { person: UiPerson }) {
  const items = [
    { label: 'Mensagens', value: person.messages.toLocaleString('pt-BR') },
    { label: 'Conversas', value: String(person.chatIds.length) },
    { label: 'Desde', value: person.first ? formatMonth(person.first) : 'sem registro' },
    { label: 'Última', value: person.last ? formatRelative(person.last) : 'sem registro' },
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
