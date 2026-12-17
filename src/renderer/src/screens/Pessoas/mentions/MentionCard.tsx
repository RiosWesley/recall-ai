import type { UiMentionChoice, UiMentionQuestion, UiMessage, UiPerson } from '../../../../../shared/api.ts'
import { MessageExcerpt } from '../../../components/MessageExcerpt/MessageExcerpt'
import { PersonOrb } from '../../../components/PersonOrb/PersonOrb'
import { plural } from '../../../lib/format'
import { chatsOf } from '../names'
import { mentionPlace } from './text'
import './MentionCard.css'

interface Props {
  q: UiMentionQuestion
  messages: Map<string, UiMessage>
  people: Map<string, UiPerson>
  onAnswer: (choice: UiMentionChoice) => void
  /** the card the user is answering now leads with the main action in ink */
  lead?: boolean
}

/** Why this is asked, in a few words. */
function why(q: UiMentionQuestion): string {
  const stake = plural(q.stake, 'anotação depende', 'anotações dependem')
  if (q.reason === 'automatica') return `Ligado sozinho pelo primeiro nome. ${stake} disso.`
  if (q.reason === 'varias') return `Mais de uma pessoa das suas conversas tem esse nome. ${stake} disso.`
  return `O nome bate só em parte. ${stake} disso.`
}

/**
 * "Pedro, na conversa com Thiago: é Pedro Duarte?" A mentioned name with the messages it comes from,
 * and the people it could be. Never blocks anything: answered here, later, or never.
 */
export function MentionCard({ q, messages, people, onAnswer, lead = true }: Props) {
  const evidence = q.messageIds.flatMap((id) => messages.get(id) ?? [])
  const single = q.candidates.length === 1 ? q.candidates[0] : null
  const where = (id: string) => {
    const p = people.get(id)
    return p ? chatsOf(p) : ''
  }
  return (
    <section className="mcard sheet-card" aria-label={`${q.name}, ${mentionPlace(q.chatId)}`}>
      <header className="mcard__head">
        <h3 className="mcard__title">
          {q.name}, {mentionPlace(q.chatId)}
        </h3>
        <p className="mcard__why">{why(q)}</p>
      </header>
      {evidence.length > 0 && (
        <div className="mcard__evidence">
          {evidence.map((m) => (
            <MessageExcerpt key={m.id} message={m} showChat={false} />
          ))}
        </div>
      )}
      {single ? (
        <>
          <p className="mcard__ask">
            <PersonOrb personId={single.personId} size={32} />
            <span>
              É a mesma pessoa que <strong>{single.name}</strong>
              {where(single.personId) && <span className="mcard__from">, de {where(single.personId)}</span>}?
            </span>
          </p>
          <div className="mcard__actions">
            <button type="button" className={`btn ${lead ? 'btn--primary' : ''}`} onClick={() => onAnswer({ kind: 'mesma', personId: single.personId })}>
              É {single.name.split(' ')[0]}
            </button>
            <button type="button" className="btn" onClick={() => onAnswer({ kind: 'outra', notPersonIds: [single.personId] })}>
              É outra pessoa
            </button>
            <button type="button" className="btn btn--quiet" onClick={() => onAnswer({ kind: 'nao-sei' })}>
              Não sei
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mcard__ask">Qual destas pessoas é?</p>
          <ul className="mcard__choices">
            {q.candidates.map((c) => (
              <li key={c.personId}>
                <button type="button" className="mcard__choice sheet-row" onClick={() => onAnswer({ kind: 'mesma', personId: c.personId })}>
                  <PersonOrb personId={c.personId} size={32} />
                  <span>
                    <strong>{c.name}</strong>
                    {where(c.personId) && <span className="mcard__from">de {where(c.personId)}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mcard__actions">
            <button type="button" className="btn" onClick={() => onAnswer({ kind: 'outra', notPersonIds: q.candidates.map((c) => c.personId) })}>
              Nenhuma delas
            </button>
            <button type="button" className="btn btn--quiet" onClick={() => onAnswer({ kind: 'nao-sei' })}>
              Não sei
            </button>
          </div>
        </>
      )}
    </section>
  )
}
