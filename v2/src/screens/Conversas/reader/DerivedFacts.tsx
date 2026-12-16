import { personById, type PersonFact, type SavedQuestion, type TimelineEvent } from '../../../fixtures/index.ts'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../../lib/format'
import { ConvIcon } from '../ConvIcon'
import { PanelSection } from './PanelSection'
import './DerivedFacts.css'

interface Props {
  facts: PersonFact[]
  events: TimelineEvent[]
  questions: SavedQuestion[]
  factsQueued: boolean
}

/** Facts, timeline moments and saved answers that cite one message, each linking to where it lives. */
export function DerivedFacts({ facts, events, questions, factsQueued }: Props) {
  if (!facts.length && !events.length && !questions.length) {
    return (
      <p className="dfacts__none">
        {factsQueued ? 'Leitura de fatos na fila' : 'Nada extraído desta mensagem'}
      </p>
    )
  }
  return (
    <>
      {facts.length > 0 && (
        <PanelSection title="Fatos">
          <ul className="dfacts__list">
            {facts.map((f) => {
              const person = personById.get(f.personId)!
              const others = f.evidenceMessageIds.length - 1
              return (
                <li key={f.id} className="dfact">
                  <PersonOrb personId={person.id} size={28} highlight={0.85} />
                  <div>
                    <p className="dfact__text">{f.text}</p>
                    <p className="dfact__meta">
                      <a href={`#/pessoas/${person.id}`} className="dlink">
                        {person.name}
                        <ConvIcon name="external" size={14} />
                      </a>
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
                <a href="#/linha-do-tempo" className="dlink">
                  Linha do tempo
                  <ConvIcon name="external" size={14} />
                </a>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
      {questions.length > 0 && (
        <PanelSection title="Citada em respostas">
          <ul className="dfacts__list">
            {questions.map((q) => (
              <li key={q.id}>
                <a href={`#/perguntar?id=${q.id}`} className="dquestion">
                  {q.question}
                </a>
              </li>
            ))}
          </ul>
        </PanelSection>
      )}
    </>
  )
}
