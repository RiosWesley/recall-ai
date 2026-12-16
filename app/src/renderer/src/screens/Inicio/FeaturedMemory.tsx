import type { CSSProperties } from 'react'
import type { UiPerson, UiPersonDetail } from '../../../../shared/api.ts'
import { personById, today } from '../../data/directory'
import { tone } from '../../components/Orb/families'
import { familyOf, PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { formatDate, plural, shortName } from '../../lib/format'
import { navigate } from '../../router/useHashRoute'
import { ago } from '../LinhaDoTempo/moments'
import { yearsAgo, type Remembered } from './model'
import './FeaturedMemory.css'

interface Props {
  person: UiPerson
  detail?: UiPersonDetail
  /** a moment of theirs from this week in an earlier year */
  remembered?: Remembered
}

/**
 * Beside the chosen person, what is stored about them, flat and legible: a moment of
 * theirs (from this week in an earlier year, else the latest), else a fact, always with
 * the words it came from. Nothing here is written for this screen.
 */
export function FeaturedMemory({ person, detail, remembered }: Props) {
  const style = { '--line-color': tone(familyOf(person.id), 3) } as CSSProperties
  const messages = new Map(detail?.messages.map((m) => [m.id, m]))
  const event = remembered?.event ?? detail?.events[0]
  const fact = !event ? detail?.facts.find((f) => f.messageIds.some((id) => messages.has(id))) : undefined
  const ids = event ? (remembered ? [remembered.anchorId, ...event.messageIds.filter((id) => id !== remembered.anchorId)] : event.messageIds) : (fact?.messageIds ?? [])
  const evidence = ids.flatMap((id) => messages.get(id) ?? [])
  const shown = evidence.slice(0, 2)
  const rest = evidence.length - shown.length
  const others = event ? event.personIds.filter((id) => id !== person.id) : []
  const openPerson = () => navigate(`/pessoas/${person.id}`)

  return (
    <article className="featured" style={style}>
      <p className="featured__when">
        {event ? `${person.name}, ${(remembered ? yearsAgo(remembered.yearsAgo) : ago(event.date, today)).replace(/^N/, 'n')}` : person.name}
        {event && <time dateTime={event.date}>{formatDate(event.date)}</time>}
      </p>
      <h2 className="featured__title">{event?.title ?? fact?.text ?? person.name}</h2>
      {event?.summary && <p className="featured__summary">{event.summary}</p>}
      {!event && !fact && detail && <p className="featured__summary">{plural(person.messages, 'mensagem', 'mensagens')}</p>}
      {shown.length > 0 && (
        <div className="featured__evidence">
          {shown.map((m) => (
            <MessageExcerpt key={m.id} message={m} />
          ))}
          {rest > 0 && <p className="featured__more">e mais {plural(rest, 'mensagem', 'mensagens')}</p>}
        </div>
      )}
      <div className="featured__foot">
        {event ? (
          <button type="button" className="btn btn--primary" onClick={() => navigate(`/linha-do-tempo?evento=${event.id}`)}>
            Abrir na linha do tempo
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={openPerson}>
            Abrir {shortName(person.name)}
          </button>
        )}
        {others.length > 0 && (
          <ul className="featured__people" aria-label="Quem estava">
            {others.slice(0, 3).map((id) => (
              <li key={id}>
                <a href={`#/pessoas/${id}`} className="featured__person" title={personById.get(id)?.name}>
                  <PersonOrb personId={id} size={28} interactive />
                  <span>{shortName(personById.get(id)?.name ?? '')}</span>
                </a>
              </li>
            ))}
            {others.length > 3 && <li className="featured__more-people">e mais {others.length - 3}</li>}
          </ul>
        )}
      </div>
    </article>
  )
}
