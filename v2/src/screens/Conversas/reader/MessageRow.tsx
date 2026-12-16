import type { ReactNode } from 'react'
import { messageById, personById, USER_ID, type Message } from '../../../fixtures/index.ts'
import { eventsByMessage, factsByMessage } from '../model/chats'
import { attachments, replies } from '../model/extras'
import { formatDateTime } from '../../../lib/format'
import { formatTime, norm } from '../model/format'
import { ConvIcon } from '../ConvIcon'
import type { SelectOpts } from './selection'
import './MessageRow.css'

interface Props {
  message: Message
  senderName: string
  /** continuation lines show their own time in the gutter on hover */
  showTime: boolean
  /** the navigator may anchor on this row (false while its period is collapsed) */
  anchored: boolean
  selected: boolean
  focusable: boolean
  onSelect: (id: string | undefined, opts?: SelectOpts) => void
  /** non-empty only when this message matches the search */
  query: string
}

/** Marks every literal hit; accent-insensitive, mapped back onto the original text. */
function highlight(text: string, query: string) {
  const q = norm(query.trim())
  if (q.length < 2) return text
  const hay = norm(text)
  // NFD stripping keeps length for precomposed accents, so indices map back 1:1
  if (hay.length !== text.length) return text
  const out: ReactNode[] = []
  let from = 0
  for (let i = hay.indexOf(q); i >= 0; i = hay.indexOf(q, i + q.length)) {
    out.push(text.slice(from, i), <mark key={i}>{text.slice(i, i + q.length)}</mark>)
    from = i + q.length
  }
  out.push(text.slice(from))
  return out
}

const derivedLabel = (facts: number, events: number) =>
  [facts && `${facts} ${facts === 1 ? 'fato' : 'fatos'}`, events && `${events} ${events === 1 ? 'momento' : 'momentos'}`].filter(Boolean).join(', ')

/** One original message. Selecting it shows what was derived from it. */
export function MessageRow({ message, senderName, showTime, anchored, selected, focusable, onSelect, query }: Props) {
  const facts = factsByMessage.get(message.id)?.length ?? 0
  const events = eventsByMessage.get(message.id)?.length ?? 0
  const file = attachments[message.id]
  const derived = derivedLabel(facts, events)
  const quoted = replies[message.id] ? messageById.get(replies[message.id]) : undefined
  return (
    <article
      className={`msg ${selected ? 'is-selected' : ''}`}
      data-mid={message.id}
      data-anchor={anchored ? message.at : undefined}
      tabIndex={focusable ? 0 : -1}
      aria-current={selected || undefined}
      aria-label={`${senderName}, ${formatDateTime(message.at)}${derived ? `, ${derived} extraídos` : ''}`}
      onClick={(e) => {
        // keep text selectable: a drag-select is not a click on the message
        if (window.getSelection()?.toString()) return
        if ((e.target as Element).closest('a, button')) return
        onSelect(selected ? undefined : message.id, { focus: true })
      }}
    >
      {showTime && (
        <time className="msg__time" dateTime={message.at}>
          {formatTime(message.at)}
        </time>
      )}
      {quoted && (
        <button
          type="button"
          className="msg__reply"
          onClick={(e) => {
            e.stopPropagation()
            onSelect(quoted.id, { scroll: 'center-smooth', focus: true })
          }}
          aria-label={`Respondendo a ${quoted.senderId === USER_ID ? 'você' : personById.get(quoted.senderId)?.name}: ${quoted.text}. Ir para a mensagem original`}
        >
          <span className="msg__reply-name">{quoted.senderId === USER_ID ? 'Você' : personById.get(quoted.senderId)?.name}</span>
          <span className="msg__reply-text">{quoted.text}</span>
        </button>
      )}
      <p className="msg__text">{highlight(message.text, query)}</p>
      {file && (
        <p className="msg__file">
          <ConvIcon name="doc" size={18} />
          <span>
            <strong>{file.name}</strong>
            <span>{file.note}</span>
          </span>
        </p>
      )}
      {derived && <span className="msg__derived">{derived}</span>}
    </article>
  )
}
