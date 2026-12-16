import { messageById, type Message } from '../../fixtures/index.ts'
import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { Icon } from '../../components/Icon/Icon'
import { contextOf, conversaPath } from '../Buscar/search/engine'
import { ThreadLine } from '../Buscar/ThreadLine'
import './SourceCard.css'

interface Props {
  n: number
  id: string
  /** lit because its clause or number is under the pointer */
  hot: boolean
  /** opened: shows the messages around it */
  open: boolean
  /** stagger slot while the answer is being read */
  slot?: number
  onHot: (on: boolean) => void
  onToggle: () => void
}

const Around = ({ messages, open }: { messages: Message[]; open: boolean }) => (
  <div className="scard__around" inert={!open}>
    <div className="scard__around-inner">
      {messages.map((m) => (
        <ThreadLine key={m.id} message={m} terms={[]} sameDay={false} />
      ))}
    </div>
  </div>
)

/** A numbered source: the original message, opening onto its neighbours, with a way into Conversas. */
export function SourceCard({ n, id, hot, open, slot, onHot, onToggle }: Props) {
  const message = messageById.get(id)!
  const around = contextOf(id, 1, 1)
  const at = around.findIndex((m) => m.id === id)
  return (
    <li
      id={`fonte-${n}`}
      className={`scard ${hot ? 'is-hot' : ''} ${open ? 'is-open' : ''} ${slot !== undefined ? 'is-arriving' : ''}`}
      style={slot !== undefined ? { animationDelay: `${slot * 70}ms` } : undefined}
      onMouseEnter={() => onHot(true)}
      onMouseLeave={() => onHot(false)}
    >
      <span className="scard__num" aria-hidden>
        {n}
      </span>
      <div className="scard__body">
        <Around messages={around.slice(0, at)} open={open} />
        <MessageExcerpt message={message} />
        <Around messages={around.slice(at + 1)} open={open} />
        <div className="scard__actions">
          <button type="button" className="scard__action" aria-expanded={open} aria-label={`${open ? 'Esconder' : 'Antes e depois'} da fonte ${n}`} onClick={onToggle}>
            {open ? 'Esconder' : 'Antes e depois'}
            <Icon name="chevronDown" size={14} />
          </button>
          <a className="scard__action scard__action--go" href={`#${conversaPath(message.chatId, id)}`}>
            Ver na conversa <Icon name="chevronRight" size={14} />
          </a>
        </div>
      </div>
    </li>
  )
}
