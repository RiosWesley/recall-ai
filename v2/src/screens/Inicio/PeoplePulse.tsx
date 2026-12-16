import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { firstName, plural } from '../../lib/format'
import { ago } from '../LinhaDoTempo/moments'
import { navigate } from '../../router/useHashRoute'
import type { Person } from '../../fixtures/index.ts'
import { activeLately, quietLately } from './model'
import './PeoplePulse.css'

function PersonRow({ people }: { people: { person: Person; detail: string }[] }) {
  return (
    <ul className="pulse__row">
      {people.map(({ person, detail }) => (
        <li key={person.id}>
          <button
            type="button"
            className="pulse__person"
            aria-label={`${person.name}, ${detail}`}
            onClick={(e) => {
              setMorphOrigin(person.id, e.currentTarget.querySelector('.orb'))
              navigate(`/pessoas/${person.id}`)
            }}
          >
            <PersonOrb personId={person.id} size={44} interactive />
            <span className="pulse__name">{firstName(person.name)}</span>
            <span className="pulse__detail">{detail}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Who is around lately and who has gone quiet, as orbs with plain words beneath. */
export function PeoplePulse() {
  const active = activeLately(3).map(({ person, messages }) => ({ person, detail: plural(messages, 'mensagem', 'mensagens') }))
  const quiet = quietLately(3).map(({ person, lastAt }) => ({ person, detail: ago(lastAt) }))
  return (
    <>
      {active.length > 0 && (
        <section className="pulse">
          <h2 className="t-label">Últimos 60 dias</h2>
          <PersonRow people={active} />
        </section>
      )}
      {quiet.length > 0 && (
        <section className="pulse">
          <h2 className="t-label">Sem notícias</h2>
          <PersonRow people={quiet} />
        </section>
      )}
    </>
  )
}
