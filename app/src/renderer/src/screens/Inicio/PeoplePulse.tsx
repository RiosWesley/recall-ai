import type { UiPerson } from '../../../../shared/api.ts'
import { today } from '../../data/directory'
import { PersonOrb } from '../../components/PersonOrb/PersonOrb'
import { setMorphOrigin } from '../../lib/flip'
import { plural, shortName } from '../../lib/format'
import { ago } from '../LinhaDoTempo/moments'
import { navigate } from '../../router/useHashRoute'
import { BandSection } from './BandSection'
import { displayName, goneQuiet } from './model'

/** how many people each group holds */
const SHOWN = 3

interface Entry {
  person: UiPerson
  name: string
  detail: string
}

function PersonRows({ people }: { people: Entry[] }) {
  return (
    <ul className="brows">
      {people.map(({ person, name, detail }) => (
        <li key={person.id}>
          <button
            type="button"
            className="brow"
            title={name}
            onClick={(e) => {
              setMorphOrigin(person.id, e.currentTarget.querySelector('.orb'))
              navigate(`/pessoas/${person.id}`)
            }}
          >
            <PersonOrb personId={person.id} size={40} interactive />
            <span className="brow__text">
              <span className="brow__main">{shortName(name)}</span>
              <span className="brow__detail">{detail}</span>
            </span>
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
  /** the name the facts give each person, by id: names a contact saved only as a number */
  nameHints: Map<string, string | null>
}

/** Who is around lately and who has really gone quiet. Each group is a column of the band and is left out when empty. */
export function PeoplePulse({ lately, all, nameHints }: Props) {
  const nameOf = (p: UiPerson) => displayName(p.name, nameHints.get(p.id))
  const active = lately
    .filter((p) => p.scoped > 0)
    .sort((a, b) => b.scoped - a.scoped)
    .slice(0, SHOWN)
    .map((person) => ({ person, name: nameOf(person), detail: plural(person.scoped, 'mensagem', 'mensagens') }))
  const quiet = goneQuiet(all, today)
    .slice(0, SHOWN)
    .map((person) => ({ person, name: nameOf(person), detail: `Última mensagem ${ago(person.last!, today)}` }))
  return (
    <>
      {active.length > 0 && (
        <BandSection title="Por perto" note="Últimos 60 dias">
          <PersonRows people={active} />
        </BandSection>
      )}
      {quiet.length > 0 && (
        <BandSection title="Sem notícias">
          <PersonRows people={quiet} />
        </BandSection>
      )}
    </>
  )
}
