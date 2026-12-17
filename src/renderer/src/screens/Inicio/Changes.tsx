import type { UiChange } from '../../../../shared/api.ts'
import { personById } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { formatDate } from '../../lib/format'
import { factText } from '../../lib/factText'
import { categoryLabel } from '../Pessoas/sheet/facts'
import { HomeSection } from './HomeSection'
import './Changes.css'

/** Facts that stopped being true because a later one took their place. Each opens the person's sheet, where both keep their messages. */
export function Changes({ changes }: { changes: UiChange[] }) {
  return (
    <HomeSection title="O que mudou" note="o que era, e o que passou a valer">
      <ul className="hrows">
        {changes.map(({ personId, before, after }) => {
          const person = personById.get(personId)
          return (
            <li key={after.id}>
              <a className="hrow change" href={`#/pessoas/${personId}`}>
                <PersonOrb personId={personId} size={32} />
                <span className="change__body">
                  <span className="change__head">
                    <span className="change__name">{person?.isUser ? 'Você' : (person?.name ?? 'Alguém')}</span>
                    <span>{categoryLabel(after.category)}</span>
                    {after.at && <time dateTime={after.at}>{formatDate(after.at)}</time>}
                  </span>
                  <span className="change__line change__line--before">
                    <span className="change__tag">Antes</span>
                    <span className="change__text">{factText(before.text, person?.name)}</span>
                  </span>
                  <span className="change__line">
                    <span className="change__tag">Agora</span>
                    <span className="change__text">{factText(after.text, person?.name)}</span>
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </HomeSection>
  )
}
