import { personById, USER_ID, type Message } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { formatTime } from '../model/format'
import { MessageRow } from './MessageRow'
import type { SelectOpts } from './selection'
import './MessageTurn.css'

interface Props {
  messages: Message[]
  collapsed: boolean
  selectedId?: string
  onSelect: (id: string | undefined, opts?: SelectOpts) => void
  query: string
  matchSet: Set<string>
}

/**
 * One sender's turn. Your own turns sit on paper and carry your champagne orb;
 * everyone else reads straight off the canvas. No bubbles, no green.
 */
export function MessageTurn({ messages, collapsed, selectedId, onSelect, query, matchSet }: Props) {
  const first = messages[0]
  const mine = first.senderId === USER_ID
  const name = mine ? 'Você' : (personById.get(first.senderId)?.name ?? 'Contato desconhecido')
  return (
    <div className={`turn ${mine ? 'turn--mine' : ''}`}>
      <span className="turn__orb">
        <PersonOrb personId={first.senderId} size={28} highlight={0.85} />
      </span>
      <div className="turn__main">
        <p className="turn__meta">
          <span className="turn__name">{name}</span>
          <time dateTime={first.at}>{formatTime(first.at)}</time>
        </p>
        {messages.map((m, i) => (
          <MessageRow
            key={m.id}
            message={m}
            senderName={name}
            showTime={i > 0}
            anchored={!collapsed}
            selected={m.id === selectedId}
            focusable={m.id === selectedId}
            onSelect={onSelect}
            query={matchSet.has(m.id) ? query : ''}
          />
        ))}
      </div>
    </div>
  )
}
