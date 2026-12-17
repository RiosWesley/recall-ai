import type { UiEvent } from '../../../../shared/api.ts'
import { personById, today } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { monthAbbr } from './format'
import { since, until } from './model'
import './EventList.css'

interface Props {
  events: UiEvent[]
  /** dates ahead read "em 2 dias"; dates behind read "há 3 semanas" */
  tense: 'ahead' | 'behind'
}

/** Stored events as compact rows: the date, what it was, who was in it. Each opens on the timeline, where its messages are. */
export function EventList({ events, tense }: Props) {
  return (
    <ul className="hrows">
      {events.map((e) => {
        const people = e.personIds.filter((id) => personById.has(id))
        return (
          <li key={e.id}>
            <a className={`hrow evrow ${e.importance >= 3 ? 'is-major' : ''}`} href={`#/linha-do-tempo?evento=${e.id}`}>
              <time className="evrow__date" dateTime={e.date}>
                <span className="evrow__day">{Number(e.date.slice(8, 10))}</span>
                <span className="evrow__month">
                  {monthAbbr(e.date)}
                  {e.date.slice(0, 4) !== today.slice(0, 4) && ` ${e.date.slice(2, 4)}`}
                </span>
              </time>
              <span className="evrow__body">
                <span className="evrow__title">{e.title}</span>
                {e.summary && <span className="evrow__summary">{e.summary}</span>}
              </span>
              <span className="evrow__side">
                <span className="evrow__when">{tense === 'ahead' ? until(e.date, today) : since(e.date, today)}</span>
                {people.length > 0 && (
                  <span className="evrow__people" title={people.map((id) => personById.get(id)!.name).join(', ')}>
                    {people.slice(0, 3).map((id) => (
                      <PersonOrb key={id} personId={id} size={20} />
                    ))}
                  </span>
                )}
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
