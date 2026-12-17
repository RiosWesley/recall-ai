import { personById } from '../../../data/directory'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../../lib/format'
import { factText } from '../../../lib/factText'
import type { Fact, TimelineEvent } from '../model/chats'
import { PanelSection } from './PanelSection'
import './DerivedFacts.css'

interface Props {
  facts: Fact[]
  events: TimelineEvent[]
  factsQueued: boolean
}

/** Facts and timeline moments that cite one message. */
export function DerivedFacts({ facts, events, factsQueued }: Props) {
  if (!facts.length && !events.length) {
    return <p className="dfacts__none">{factsQueued ? 'Leitura de fatos na fila' : 'Nada extraído desta mensagem'}</p>
  }
  return (
    <>
      {facts.length > 0 && (
        <PanelSection title="Fatos">
          <ul className="dfacts__list">
            {facts.map((f) => {
              const person = f.participantId ? personById.get(f.participantId) : undefined
              const others = f.messageIds.length - 1
              return (
                <li key={f.id} className="dfact">
                  {person && <PersonOrb personId={person.id} size={28} highlight={0.85} />}
                  <div>
                    <p className="dfact__text">{factText(f.text, person?.name)}</p>
                    <p className="dfact__meta">
                      <span>{person?.name ?? 'Sobre a conversa'}</span>
                      {others > 0 && <span>+{others === 1 ? '1 fonte' : `${others} fontes`}</span>}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </PanelSection>
      )}
      {events.length > 0 && (
        <PanelSection title="Momentos">
          <ul className="dfacts__list">
            {events.map((e) => (
              <li key={e.id} className="devent">
                <time dateTime={e.date}>{formatDate(e.date)}</time>
                <p className="devent__title">{e.title}</p>
                <p className="devent__summary">{e.summary}</p>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
    </>
  )
}
