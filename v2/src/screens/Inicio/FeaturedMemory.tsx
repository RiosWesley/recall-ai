import type { CSSProperties } from 'react'
import { messageById, personById } from '../../fixtures/index.ts'
import { tone } from '../../components/Orb/families'
import { familyOf, PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { MessageExcerpt } from '../../components/MessageExcerpt/MessageExcerpt'
import { formatDate, firstName, plural } from '../../lib/format'
import { navigate } from '../../router/useHashRoute'
import type { Moment } from '../LinhaDoTempo/moments'
import './FeaturedMemory.css'

interface Props {
  moment: Moment
  when: string
  /** message to lead with (the one closest to today's date, for "neste dia") */
  leadId?: string
}

/** The chosen memory, flat and legible: what happened, who was there, and the words it was said in. */
export function FeaturedMemory({ moment, when, leadId }: Props) {
  const ids = leadId ? [leadId, ...moment.messageIds.filter((id) => id !== leadId)] : moment.messageIds
  const shown = ids.slice(0, 2)
  const rest = moment.messageIds.length - shown.length
  return (
    <article className="featured" style={{ '--line-color': tone(familyOf(moment.personIds[0]), 3) } as CSSProperties}>
      <p className="featured__when">
        {when}
        <time dateTime={moment.date}>{formatDate(moment.date)}</time>
      </p>
      <h2 className="featured__title">{moment.title}</h2>
      <p className="featured__summary">{moment.summary}</p>
      <div className="featured__evidence">
        {shown.map((id) => (
          <MessageExcerpt key={id} message={messageById.get(id)!} />
        ))}
        {rest > 0 && <p className="featured__more">e mais {plural(rest, 'mensagem', 'mensagens')}</p>}
      </div>
      <div className="featured__foot">
        <button type="button" className="btn btn--primary" onClick={() => navigate(`/linha-do-tempo?evento=${moment.id}`)}>
          Abrir na linha do tempo
        </button>
        <ul className="featured__people" aria-label="Quem estava">
          {moment.personIds.slice(0, 3).map((id) => (
            <li key={id}>
              <a href={`#/pessoas/${id}`} className="featured__person" title={personById.get(id)!.name}>
                <PersonOrb personId={id} size={28} interactive />
                <span>{firstName(personById.get(id)!.name)}</span>
              </a>
            </li>
          ))}
          {moment.personIds.length > 3 && (
            <li className="featured__more-people" title={moment.personIds.slice(3).map((id) => personById.get(id)!.name).join(', ')}>
              e mais {moment.personIds.length - 3}
            </li>
          )}
        </ul>
      </div>
    </article>
  )
}
