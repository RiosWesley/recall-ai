import type { UiPerson } from '../../../../shared/api.ts'
import { today } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { plural, shortName } from '../../lib/format'
import { ago } from '../LinhaDoTempo/moments'
import { navigate } from '../../router/useHashRoute'
import './PeoplePulse.css'

function PersonRow({ people }: { people: { person: UiPerson; detail: string }[] }) {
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
            <span className="pulse__name">{shortName(person.name)}</span>
            <span className="pulse__detail">{detail}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

interface Props {
  /** everyone but you, counted over the last 60 days (`scoped`) */
  lately: UiPerson[]
  /** everyone but you, all time */
  all: UiPerson[]
}

/** Who is around lately and who has gone quiet, as orbs with plain words beneath. */
export function PeoplePulse({ lately, all }: Props) {
  const active = lately
    .filter((p) => p.scoped > 0)
    .sort((a, b) => b.scoped - a.scoped)
    .slice(0, 3)
    .map((person) => ({ person, detail: plural(person.scoped, 'mensagem', 'mensagens') }))
  // real history (3+ messages), longest silence first
  const quiet = all
    .filter((p) => p.messages >= 3 && p.last)
    .sort((a, b) => a.last!.localeCompare(b.last!))
    .slice(0, 3)
    .map((person) => ({ person, detail: ago(person.last!, today) }))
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
