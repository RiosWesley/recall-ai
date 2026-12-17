import { isSelf, personById, type Message } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { formatDateTime, firstName } from '../../lib/format'
import type { Hit } from './search/engine'
import { Highlight } from './Highlight'
import { messageText } from '../../lib/mediaText'
import './ThreadLine.css'

interface Props {
  message: Message
  /** present when this message matched; absent for the context around it */
  hit?: Hit
  terms: string[]
  /** show only the time when the passage already shows the day */
  sameDay: boolean
}

const time = (iso: string) => iso.slice(11, 16)
const senderName = (id: string, short: boolean) => (isSelf(id) ? 'Você' : short ? firstName(personById.get(id)?.name ?? '') : personById.get(id)?.name)

/** One message of a passage: matched ones in full with their sender's orb, context ones quiet. */
export function ThreadLine({ message, hit, terms, sameDay }: Props) {
  const when = sameDay ? time(message.at) : formatDateTime(message.at)
  // a voice note or photo matched by what was read from it
  const text = messageText(message)
  if (!hit) {
    return (
      <div className="tline tline--context">
        <span className="tline__meta">
          <span className="tline__who">{senderName(message.senderId, true)}</span> <time dateTime={message.at}>{when}</time>
        </span>
        <span className="tline__text">{text}</span>
      </div>
    )
  }
  return (
    <div className={`tline tline--hit tline--${hit.via}`}>
      <PersonOrb personId={message.senderId} size={28} />
      <div className="tline__main">
        <p className="tline__meta">
          <span className="tline__who">{senderName(message.senderId, false)}</span>
          <time dateTime={message.at}>{when}</time>
        </p>
        <p className="tline__text">{hit.via === 'palavras' ? <Highlight text={text} terms={terms} /> : text}</p>
      </div>
    </div>
  )
}
