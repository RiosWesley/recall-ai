import { chatById } from '../../fixtures/index.ts'
import { Icon } from '../../components/Icon/Icon'
import { formatDate } from '../../lib/format'
import { conversaPath, type Passage } from './search/engine'
import { ThreadLine } from './ThreadLine'
import './ResultCard.css'

interface Props {
  passage: Passage
  terms: string[]
  active: boolean
  onHover: () => void
}

/** A passage of one chat: matched messages in full, a line of context each side. Opens in Conversas. */
export function ResultCard({ passage, terms, active, onHover }: Props) {
  const chat = chatById.get(passage.chatId)!
  const day = passage.at.slice(0, 10)
  return (
    <a
      id={`res-${passage.key}`}
      role="option"
      aria-selected={active}
      href={`#${conversaPath(passage.chatId, passage.key)}`}
      className={`rcard ${active ? 'is-active' : ''}`}
      onMouseEnter={onHover}
    >
      <header className="rcard__head">
        <span className="rcard__chat">{chat.kind === 'direta' ? `Conversa com ${chat.name}` : chat.name}</span>
        <time dateTime={day}>{formatDate(day)}</time>
        <span className="rcard__open">
          Abrir <Icon name="chevronRight" size={14} />
        </span>
      </header>
      <div className="rcard__thread">
        {passage.messages.map((m) => (
          <ThreadLine key={m.id} message={m} hit={passage.hits.get(m.id)} terms={terms} sameDay={m.at.startsWith(day)} />
        ))}
      </div>
    </a>
  )
}
