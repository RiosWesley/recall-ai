import type { ReactNode } from 'react'
import type { Message } from '../../../data/directory'
import { useReader } from './readerContext'
import { formatDateTime } from '../../../lib/format'
import { formatTime, norm } from '../model/format'
import type { SelectOpts } from './selection'
import { MediaBlock } from './MediaBlock'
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

const MEDIA: Record<string, string> = {
  image: 'Foto', video: 'Vídeo', audio: 'Áudio', sticker: 'Figurinha', gif: 'GIF',
  document: 'Documento', contact: 'Contato', location: 'Localização',
}
// a media message whose file Recall does not have: the export only says one was there
const placeholder = (m: Message) =>
  m.kind === 'deleted' ? 'Mensagem apagada' : `${MEDIA[m.mediaType ?? ''] ?? 'Mídia'} · arquivo não guardado`

/** One original message. Selecting it shows what was derived from it. */
export function MessageRow({ message, senderName, showTime, anchored, selected, focusable, onSelect, query }: Props) {
  const { factsByMessage, eventsByMessage } = useReader()
  const facts = factsByMessage.get(message.id)?.length ?? 0
  const events = eventsByMessage.get(message.id)?.length ?? 0
  const derived = derivedLabel(facts, events)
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
      {message.kind === 'text' ? (
        <p className="msg__text">{highlight(message.text, query)}</p>
      ) : message.media ? (
        <MediaBlock media={message.media} />
      ) : (
        <p className="msg__text msg__text--placeholder">{placeholder(message)}</p>
      )}
      {derived && <span className="msg__derived">{derived}</span>}
    </article>
  )
}
