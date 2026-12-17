import { sentences } from '../../../lib/sentences'
import { Fragment } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { plural } from '../../../lib/format'
import type { Message } from '../../../data/directory'
import type { Session } from '../model/chats'
import { formatDay, formatShortRange, sameDay } from '../model/format'
import { MessageTurn } from './MessageTurn'
import type { SelectOpts } from './selection'
import './SessionBlock.css'

interface Props {
  session: Session
  collapsed: boolean
  onToggle: () => void
  selectedId?: string
  onSelect: (id: string | undefined, opts?: SelectOpts) => void
  query: string
  matchSet: Set<string>
}

const TURN_GAP = 10 * 60_000

/** Consecutive messages from one sender, same day, under ten minutes apart, read as one turn. */
function groupTurns(messages: Message[]): Message[][] {
  const turns: Message[][] = []
  for (const m of messages) {
    const cur = turns.at(-1)
    const prev = cur?.at(-1)
    const joins = prev && m.kind !== 'system' && prev.kind !== 'system' && prev.senderId === m.senderId && sameDay(prev.at, m.at) && Date.parse(m.at) - Date.parse(prev.at) <= TURN_GAP
    if (joins) cur!.push(m)
    else turns.push([m])
  }
  return turns
}

/** A period of the conversation: its summary as a heading, and the messages it collapses to. */
export function SessionBlock({ session, collapsed, onToggle, selectedId, onSelect, query, matchSet }: Props) {
  const multiDay = !sameDay(session.start, session.end)
  const turns = groupTurns(session.messages)
  const bodyId = `periodo-${session.id}`
  // the first sentence carries the period; the rest reads as text under it, not as one long heading
  const [lead, ...rest] = session.summary ? sentences(session.summary) : []
  return (
    <section className={`period ${collapsed ? 'is-collapsed' : ''}`}>
      <h2 className="period__head">
        <button type="button" aria-expanded={!collapsed} aria-controls={bodyId} onClick={onToggle} data-anchor={session.start}>
          <span className="period__when">
            {formatShortRange(session.start, session.end)}
            <span aria-hidden> · </span>
            {plural(session.messages.length, 'mensagem', 'mensagens')}
          </span>
          <span className={`period__summary ${session.summary ? '' : 'is-pending'}`}>
            {lead ?? (session.messages.filter((m) => m.kind === 'text').length < 5 ? 'Mês curto, sem resumo' : 'Resumo pendente')}
          </span>
          {rest.length > 0 && <span className="period__rest">{rest.join(' ')}</span>}
          <Icon name="chevronDown" size={16} />
        </button>
      </h2>
      <div className="period__body" id={bodyId} inert={collapsed}>
        <div className="period__inner">
          {turns.map((turn, i) => {
            const first = turn[0]
            const newDay = multiDay && (i === 0 || !sameDay(turns[i - 1][0].at, first.at))
            return (
              <Fragment key={first.id}>
                {newDay && (
                  <p className="period__day">
                    <span>{formatDay(first.at)}</span>
                  </p>
                )}
                {first.kind === 'system' ? (
                  <p className="period__system">{first.text}</p>
                ) : (
                <MessageTurn messages={turn} collapsed={collapsed} selectedId={selectedId} onSelect={onSelect} query={query} matchSet={matchSet} />
                )}
              </Fragment>
            )
          })}
        </div>
      </div>
    </section>
  )
}
