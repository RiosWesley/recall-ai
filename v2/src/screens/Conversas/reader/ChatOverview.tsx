import { useMemo } from 'react'
import { data, personById } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../../lib/format'
import type { ChatInfo } from '../model/chats'
import { PanelSection } from './PanelSection'
import { ImportStatus } from './ImportStatus'
import './ChatOverview.css'

interface Props {
  info: ChatInfo
  onSelect: (messageId: string) => void
}

/** With nothing selected: every fact and moment this chat produced, each a way into its first source message. */
export function ChatOverview({ info, onSelect }: Props) {
  const { facts, events, byPerson } = useMemo(() => {
    const ids = new Set(info.messages.map((m) => m.id))
    const firstIn = (refs: string[]) => info.messages.find((m) => refs.includes(m.id))?.id
    const facts = data.facts.filter((f) => f.evidenceMessageIds.some((id) => ids.has(id))).map((f) => ({ fact: f, source: firstIn(f.evidenceMessageIds)! }))
    const events = data.timeline
      .filter((e) => e.messageIds.some((id) => ids.has(id)))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({ event: e, source: firstIn(e.messageIds)! }))
    return { facts, events, byPerson: Map.groupBy(facts, (f) => f.fact.personId) }
  }, [info])

  return (
    <>
      <header className="dpanel__head">
        <div>
          <h2>Desta conversa</h2>
          {!facts.length && !events.length && <p>Nenhum fato ou momento ainda</p>}
        </div>
      </header>
      {events.length > 0 && (
        <PanelSection title="Momentos">
          <ul className="cover__list">
            {events.map(({ event, source }) => (
              <li key={event.id}>
                <button type="button" className="cover__item" onClick={() => onSelect(source)}>
                  <time dateTime={event.date}>{formatDate(event.date)}</time>
                  <span>{event.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
      {byPerson.size > 0 && (
        <PanelSection title="Fatos">
          <ul className="cover__people">
            {[...byPerson].map(([personId, list]) => (
              <li key={personId}>
                <p className="cover__person">
                  <PersonOrb personId={personId} size={24} highlight={0.85} />
                  <a href={`#/pessoas/${personId}`}>{personById.get(personId)?.name}</a>
                </p>
                <ul className="cover__list">
                  {list.map(({ fact, source }) => (
                    <li key={fact.id}>
                      <button type="button" className="cover__item cover__item--fact" onClick={() => onSelect(source)}>
                        {fact.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
      <ImportStatus info={info} />
    </>
  )
}
