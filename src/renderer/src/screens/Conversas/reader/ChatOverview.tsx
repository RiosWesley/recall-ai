import { useMemo } from 'react'
import { personById } from '../../../data/directory'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../../lib/format'
import type { ReaderInfo } from '../model/chats'
import { PanelSection } from './PanelSection'
import { ImportStatus } from './ImportStatus'
import { MergeEntry } from '../merge/MergeEntry'
import './ChatOverview.css'

interface Props {
  info: ReaderInfo
  onSelect: (messageId: string) => void
}

/** With nothing selected: every fact and moment this chat produced, each a way into its first source message. */
export function ChatOverview({ info, onSelect }: Props) {
  const { facts, events, byPerson } = useMemo(() => {
    // sources are message ids in order; the first one in this chat is where the link lands
    const firstIn = (refs: string[]) => refs.find((id) => info.messageById.has(id))
    const facts = info.facts.flatMap((f) => (firstIn(f.messageIds) ? [{ fact: f, source: firstIn(f.messageIds)! }] : []))
    const events = info.events.flatMap((e) => (firstIn(e.messageIds) ? [{ event: e, source: firstIn(e.messageIds)! }] : []))
    return { facts, events, byPerson: Map.groupBy(facts, (f) => f.fact.participantId ?? '') }
  }, [info])

  return (
    <>
      <header className="dpanel__head">
        <div>
          <h2>Desta conversa</h2>
          {!facts.length && !events.length && <p>{info.processing?.factsQueued ? 'Leitura de fatos na fila' : 'Nenhum fato ou momento ainda'}</p>}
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
                  {personId && <PersonOrb personId={personId} size={24} highlight={0.85} />}
                  <span>{personById.get(personId)?.name ?? 'Sobre a conversa'}</span>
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
      <MergeEntry chat={info.chat} />
    </>
  )
}
