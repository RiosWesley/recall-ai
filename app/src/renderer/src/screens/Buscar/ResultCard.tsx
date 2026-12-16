import type { CSSProperties } from 'react'
import { chatById } from '../../data/directory'
import { tone } from '../../components/Orb/families'
import { familyOf } from '../../components/PersonOrb/PersonOrb'
import { Icon } from '../../components/Icon/Icon'
import { formatDate } from '../../lib/format'
import { conversaPath, type Passage } from './search/engine'
import { ThreadLine } from './ThreadLine'
import { MarkAnswer } from '../../components/MarkAnswer/MarkAnswer'
import './ResultCard.css'

interface Props {
  passage: Passage
  terms: string[]
  question: string
  active: boolean
  onHover: () => void
}

/** A passage of one chat: matched messages in full, a line of context each side. Opens in Conversas. */
export function ResultCard({ passage, terms, question, active, onHover }: Props) {
  const chat = chatById.get(passage.chatId)!
  const day = passage.at.slice(0, 10)
  // whose words these are: the first matched sender's colour runs down the passage
  const lead = passage.messages.find((m) => passage.hits.has(m.id)) ?? passage.messages[0]
  return (
    // the mark sits beside the link, not in it: a button inside a link is invalid
    <div className={`rcard-wrap ${active ? 'is-active' : ''}`} role="none" onMouseEnter={onHover}>
      <a
        id={`res-${passage.key}`}
        role="option"
        aria-selected={active}
        href={`#${conversaPath(passage.chatId, passage.key)}`}
        className={`rcard ${active ? 'is-active' : ''}`}
        style={{ '--who': tone(familyOf(lead.senderId), 2), '--who-deep': tone(familyOf(lead.senderId), 3) } as CSSProperties}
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
      {/* every matched message: the first hit is often the question, not the answer */}
      <MarkAnswer key={question} question={question} messageIds={[...passage.hits.keys()]} className="rcard__mark" />
    </div>
  )
}
