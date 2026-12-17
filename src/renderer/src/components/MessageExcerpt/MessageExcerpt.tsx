import { useState, type CSSProperties } from 'react'
import { chatById, senderName, type Message } from '../../data/directory'
import { familyOf, PersonOrb } from '../PersonOrb/PersonOrb'
import { tone } from '../Orb/families'
import { formatDateTime } from '../../lib/format'
import { messageText } from '../../lib/mediaText'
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
  // a media message stands as its transcription or description, labelled as automatic
  const full = messageText(message)
  const long = full.length > LONG
  const text = long && !open ? `${full.slice(0, FOLDED).trimEnd()}…` : full
  // the sender's orb colour, for surfaces that want to pick it up
  const tint = { '--excerpt-tint': tone(familyOf(message.senderId), 2) } as CSSProperties
  return (
    <figure className="excerpt" style={tint}>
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
