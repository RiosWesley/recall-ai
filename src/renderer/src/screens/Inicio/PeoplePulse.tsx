import type { UiPerson } from '../../../../shared/api.ts'
import { today } from '../../data/directory'
import { shortName } from '../../lib/format'
import { HomeCapsule, OrbStack } from './HomeCapsule'
import { displayName, goneQuiet } from './model'

/** how many people each capsule names */
const SHOWN = 3
const names = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

interface Props {
  /** everyone but you, counted over the last 60 days (`scoped`) */
  lately: UiPerson[]
  /** everyone but you, all time */
  all: UiPerson[]
  /** the name the facts give each person, by id: names a contact saved only as a number */
  nameHints: Map<string, string | null>
}

/** Who is around lately and who has really gone quiet. Each is a capsule and is left out when empty. */
export function PeoplePulse({ lately, all, nameHints }: Props) {
  const list = (people: UiPerson[]) => names.format(people.map((p) => shortName(displayName(p.name, nameHints.get(p.id)))))
  const active = lately
    .filter((p) => p.scoped > 0)
    .sort((a, b) => b.scoped - a.scoped)
    .slice(0, SHOWN)
  const quiet = goneQuiet(all, today).slice(0, SHOWN)
  return (
    <>
      {active.length > 0 && <HomeCapsule label="Por perto" note="60 dias" main={list(active)} lead={<OrbStack ids={active.map((p) => p.id)} />} to="pessoas" />}
      {quiet.length > 0 && <HomeCapsule label="Sem notícias" main={list(quiet)} lead={<OrbStack ids={quiet.map((p) => p.id)} />} to={`pessoas/${quiet[0].id}`} />}
    </>
  )
}
