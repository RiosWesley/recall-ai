import { personById } from '../../data/directory'
import { firstName, plural } from '../../lib/format'
import type { Filters } from './model'
import './TimelineEmpty.css'

interface Props {
  filters: Filters
  /** messages that still match the person filter */
  messageCount: number
  onClear: () => void
}

/** No moment passes the filters. Says what was asked and what does exist. */
export function TimelineEmpty({ filters, messageCount, onClear }: Props) {
  const person = filters.personId ? personById.get(filters.personId) : undefined
  const who = person ? firstName(person.name) : undefined
  return (
    <div className="tlempty" role="status">
      <p className="tlempty__title">Nenhum momento{person ? ` com ${person.name}` : ''}</p>
      <p className="tlempty__detail">
        {messageCount > 0 ? `${who ? `${who} aparece em` : 'Há'} ${plural(messageCount, 'mensagem', 'mensagens')}, mas nenhuma virou momento ainda` : 'Nenhuma mensagem nesse recorte'}
      </p>
      <button type="button" className="btn" onClick={onClear}>
        Limpar filtros
      </button>
    </div>
  )
}
