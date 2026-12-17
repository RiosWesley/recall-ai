import type { UiEvent } from '../../../../shared/api.ts'
import { personById, today } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { shortName } from '../../lib/format'
import { navigate } from '../../router/useHashRoute'
import { monthAbbr } from './format'
import { capital, since, until } from './model'
import './EventLead.css'

/** One stored event as the lead of the screen: when it is, what it is, who is in it. */
export function EventLead({ event, tense }: { event: UiEvent; tense: 'ahead' | 'behind' }) {
  const people = event.personIds.filter((id) => personById.has(id))
  return (
    <article className="elead">
      <p className="elead__when">
        <strong>{tense === 'ahead' ? 'A seguir' : 'Aconteceu há pouco'}</strong>
        <span>{capital(tense === 'ahead' ? until(event.date, today) : since(event.date, today))}</span>
      </p>
      <div className="elead__main">
        <time className="elead__date" dateTime={event.date}>
          <span>{Number(event.date.slice(8, 10))}</span>
          {monthAbbr(event.date)}
        </time>
        <h1 className="elead__title">{event.title}</h1>
      </div>
      {event.summary && <p className="elead__summary">{event.summary}</p>}
      <div className="elead__foot">
        <button type="button" className="btn btn--primary" onClick={() => navigate(`/linha-do-tempo?evento=${event.id}`)}>
          Abrir na linha do tempo
        </button>
        {people.slice(0, 4).map((id) => (
          <a key={id} className="elead__person" href={`#/pessoas/${id}`}>
            <PersonOrb personId={id} size={28} interactive />
            {personById.get(id)!.isUser ? 'Você' : shortName(personById.get(id)!.name)}
          </a>
        ))}
      </div>
    </article>
  )
}
