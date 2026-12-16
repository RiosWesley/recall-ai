import { chatById, personById, USER_ID, type Message } from '../../fixtures/index.ts'
import { PersonOrb } from '../PersonOrb/PersonOrb'
import { formatDateTime } from '../../lib/format'
import './MessageExcerpt.css'

interface Props {
  message: Message
  /** hide the chat name when the context already shows it */
  showChat?: boolean
}

/** The original message, flat and legible. Used as evidence everywhere. */
export function MessageExcerpt({ message, showChat = true }: Props) {
  const sender = personById.get(message.senderId)
  const isUser = message.senderId === USER_ID
  const chat = chatById.get(message.chatId)
  return (
    <figure className="excerpt">
      <PersonOrb personId={message.senderId} size={28} />
      <div className="excerpt__main">
        <figcaption className="excerpt__meta">
          <span className="excerpt__sender">{isUser ? 'Você' : sender?.name}</span>
          {showChat && chat && <span>em {chat.name}</span>}
          <time dateTime={message.at}>{formatDateTime(message.at)}</time>
        </figcaption>
        <blockquote className="excerpt__text">{message.text}</blockquote>
      </div>
    </figure>
  )
}
