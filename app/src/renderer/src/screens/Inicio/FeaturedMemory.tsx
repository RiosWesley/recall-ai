import type { CSSProperties } from 'react'
import type { UiMessage } from '../../../../shared/api.ts'
import { personById } from '../../data/directory'
import { tone } from '../../components/Orb/families'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { formatDate, plural, shortName } from '../../lib/format'
import { navigate } from '../../router/useHashRoute'
import { momentFamily } from '../LinhaDoTempo/moments'
import { yearsAgo, type Remembered } from './model'
import './FeaturedMemory.css'

interface Props {
  /** a stored event from this week in an earlier year */
  remembered: Remembered
  /** the messages the timeline's events cite */
  messages: Map<string, UiMessage>
  /** other events from this same week, shown as links under the main one */
  also: Remembered[]
}

/**
 * The memory of the day: a stored event from this week in an earlier year, with the
 * words it came from. Nothing here is written for this screen.
 */
export function FeaturedMemory({ remembered, messages, also }: Props) {
  const { event, anchorId } = remembered
  const family = momentFamily(event)
  const style = { '--line-color': tone(family, 3), '--tint': tone(family, 1) } as CSSProperties
  const evidence = [anchorId, ...event.messageIds.filter((id) => id !== anchorId)].flatMap((id) => messages.get(id) ?? [])
  const shown = evidence.slice(0, 2)
  const rest = evidence.length - shown.length
  const people = event.personIds.filter((id) => personById.has(id))
  return (
    <article className="featured" style={style}>
      <p className="featured__when">
        {yearsAgo(remembered.yearsAgo)}
        <time dateTime={event.date}>{formatDate(event.date)}</time>
      </p>
      <h2 className="featured__title">{event.title}</h2>
      {event.summary && <p className="featured__summary">{event.summary}</p>}
      {shown.length > 0 && (
        <div className="featured__evidence">
          {shown.map((m) => (
            <MessageExcerpt key={m.id} message={m} />
          ))}
          {rest > 0 && <p className="featured__more">e mais {plural(rest, 'mensagem', 'mensagens')}</p>}
        </div>
      )}
      <div className="featured__foot">
        <button type="button" className="btn btn--primary" onClick={() => navigate(`/linha-do-tempo?evento=${event.id}`)}>
          Abrir na linha do tempo
        </button>
        {people.length > 0 && (
          <ul className="featured__people" aria-label="Quem estava">
            {people.slice(0, 3).map((id) => (
              <li key={id}>
                <a href={`#/pessoas/${id}`} className="featured__person" title={personById.get(id)!.name}>
                  <PersonOrb personId={id} size={28} interactive />
                  <span>{shortName(personById.get(id)!.name)}</span>
                </a>
              </li>
            ))}
            {people.length > 3 && <li className="featured__more-people">e mais {people.length - 3}</li>}
          </ul>
        )}
      </div>
      {also.length > 0 && (
        <ul className="featured__also" aria-label="Também nesta semana, em outros anos">
          {also.map((r) => (
            <li key={r.event.id}>
              <a href={`#/linha-do-tempo?evento=${r.event.id}`}>
                <span className="featured__also-year">{r.event.date.slice(0, 4)}</span>
                <span className="featured__also-title">{r.event.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
