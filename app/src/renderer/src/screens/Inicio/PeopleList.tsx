import type { UiPerson } from '../../../../shared/api.ts'
import { today } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { navigate } from '../../router/useHashRoute'
import { chatsOf } from '../Pessoas/names'
import { HomeSection } from './HomeSection'
import { countOf, monthLabel } from './format'
import { isPhone, since } from './model'
import './PeopleList.css'

interface Props {
  /** most present lately first */
  people: UiPerson[]
  total: number
  /** the stored text about each person, by id */
  about: Map<string, { text: string; nameHint: string | null }>
}

/** Who you talk to: the orb, the name, and a line of what is stored about them, else where they write. Opens the sheet. */
export function PeopleList({ people, total, about }: Props) {
  return (
    <HomeSection title="Pessoas" note={total > people.length ? `${people.length} de ${total}` : undefined} link={{ href: '#/pessoas', label: 'Ver todas' }}>
      <ul className="hrows">
        {people.map((p) => {
          const a = about.get(p.id)
          const hint = a?.nameHint && isPhone(p.name) ? a.nameHint : null
          return (
            <li key={p.id}>
              <button
                type="button"
                className="hrow prow"
                onClick={(e) => {
                  setMorphOrigin(p.id, e.currentTarget.querySelector('.orb'))
                  navigate(`/pessoas/${p.id}`)
                }}
              >
                <PersonOrb personId={p.id} size={40} interactive />
                <span className="prow__body">
                  <span className="prow__head">
                    <span className="prow__name">{p.name}</span>
                    {hint && <span className="prow__hint">{hint}</span>}
                    {p.last && <span className="prow__last">{since(p.last, today)}</span>}
                  </span>
                  <span className="prow__about">{a?.text ?? `${countOf(p.messages, 'mensagem', 'mensagens')} em ${chatsOf(p)}${p.first ? `, desde ${monthLabel(p.first)}` : ''}`}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </HomeSection>
  )
}
