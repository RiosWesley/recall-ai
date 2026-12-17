import { useState } from 'react'
import { chatById, senderName, type Message } from '../../data/directory'
import { PersonOrb } from '../PersonOrb/PersonOrb'
import { formatDateTime } from '../../lib/format'
import './MessageExcerpt.css'

interface Props {
  message: Message
  /** hide the chat name when the context already shows it */
  showChat?: boolean
}

/** a pasted text or a long rant is folded: the evidence is usually in the first lines */
const LONG = 520
const FOLDED = 360

/** The original message, flat and legible. Used as evidence everywhere. */
export function MessageExcerpt({ message, showChat = true }: Props) {
  const chat = chatById.get(message.chatId)
  const [open, setOpen] = useState(false)
  const long = message.text.length > LONG
  const text = long && !open ? `${message.text.slice(0, FOLDED).trimEnd()}…` : message.text
  return (
    <figure className="excerpt">
      <PersonOrb personId={message.senderId} size={28} />
      <div className="excerpt__main">
        <figcaption className="excerpt__meta">
          <span className="excerpt__sender">{senderName(message.senderId)}</span>
          {showChat && chat && <span>em {chat.name}</span>}
          <time dateTime={message.at}>{formatDateTime(message.at)}</time>
        </figcaption>
        <blockquote className="excerpt__text">{text}</blockquote>
        {long && (
          <button type="button" className="excerpt__fold" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Mostrar menos' : 'Mostrar a mensagem inteira'}
          </button>
        )}
      </div>
    </figure>
  )
}
