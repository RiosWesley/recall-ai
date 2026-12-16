import { circleLabels, personById } from '../../fixtures/index.ts'
import { firstName, plural } from '../../lib/format'
import { kindLabels } from './moments'
import type { Filters } from './model'
import './TimelineEmpty.css'

interface Props {
  filters: Filters
  /** messages that still match the person/circle part of the filter */
  messageCount: number
  onClear: () => void
}

/** No moment passes the filters. Says what was asked and what does exist. */
export function TimelineEmpty({ filters, messageCount, onClear }: Props) {
  const person = filters.personId ? personById.get(filters.personId) : undefined
  const parts = [
    person && `com ${person.name}`,
    filters.circle && `em ${circleLabels[filters.circle]}`,
    filters.kind && `entre ${kindLabels[filters.kind].toLowerCase()}`,
  ].filter(Boolean)
  const who = person ? firstName(person.name) : undefined
  return (
    <div className="tlempty" role="status">
      <p className="tlempty__title">Nenhum momento {parts.join(' ')}</p>
      <p className="tlempty__detail">
        {messageCount > 0
          ? `${who ? `${who} aparece em` : 'Há'} ${plural(messageCount, 'mensagem', 'mensagens')} nesse recorte, mas nenhuma virou momento ainda`
          : 'Nenhuma mensagem nesse recorte'}
      </p>
      <button type="button" className="btn" onClick={onClear}>
        Limpar filtros
      </button>
    </div>
  )
}
