import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { Icon } from '../../components/Icon/Icon'
import { conversaPath } from '../Buscar/search/engine'
import { known } from './answers'
import { MarkAnswer } from '../../components/MarkAnswer/MarkAnswer'
import './SourceCard.css'

interface Props {
  n: number
  id: string
  question: string
  /** lit because its clause or number is under the pointer */
  hot: boolean
  /** the citation last clicked */
  open: boolean
  /** stagger slot while the answer is being read */
  slot?: number
  onHot: (on: boolean) => void
}

/** A numbered source: the original message, with a way into Conversas to read around it. */
export function SourceCard({ n, id, question, hot, open, slot, onHot }: Props) {
  const message = known.get(id)
  if (!message) return null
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
        <MessageExcerpt message={message} />
        <div className="scard__actions">
          <MarkAnswer key={question} question={question} messageIds={[id]} />
          <a className="scard__action scard__action--go" href={`#${conversaPath(message.chatId, id)}`}>
            Ver na conversa <Icon name="chevronRight" size={14} />
          </a>
        </div>
      </div>
    </li>
  )
}
