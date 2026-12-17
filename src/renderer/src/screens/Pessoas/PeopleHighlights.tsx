import { useMemo } from 'react'
import type { UiPerson } from '../../../../shared/api.ts'
import { today } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import { shortName } from '../../lib/format'
import { HomeCapsule, OrbStack } from '../Inicio/HomeCapsule'
import { displayName, goneQuiet, since } from '../Inicio/model'
import { formatShortMonth } from '../Conversas/model/format'
import './PeopleHighlights.css'

/** "lately": who wrote in the last 60 days, as on Início */
const LATELY_DAYS = 60
const SHOWN = 3
const names = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

const daysAgo = (n: number) => {
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

/**
 * Over the map, what its sizes do not say: who is around lately, who has gone quiet, who you have known longest.
 * Always over all of time, whatever the filters; each capsule opens the person it names first.
 */
export function PeopleHighlights() {
  const all = useIpc('people:list', [{}], ['data:changed']).data?.people
  const lately = useIpc('people:list', [{ since: daysAgo(LATELY_DAYS) }], ['data:changed']).data?.people
  const hints = useIpc('home:get', [today], ['data:changed']).data?.about
  const name = useMemo(() => {
    const byId = new Map(hints?.map((a) => [a.personId, a.nameHint]))
    return (p: UiPerson) => shortName(displayName(p.name, byId.get(p.id)))
  }, [hints])

  if (!all || !lately) return null
  const others = all.filter((p) => !p.isSelf)
  const active = lately.filter((p) => !p.isSelf && p.scoped > 0).sort((a, b) => b.scoped - a.scoped).slice(0, SHOWN)
  const quiet = goneQuiet(others, today).slice(0, SHOWN)
  const oldest = others.filter((p) => p.first).sort((a, b) => a.first!.localeCompare(b.first!))[0]
  const list = (people: UiPerson[]) => names.format(people.map(name))
  if (!active.length && !quiet.length && !oldest) return null

  return (
    <div className="phigh" role="group" aria-label="Destaques">
      {active.length > 0 && <HomeCapsule label="Por perto" note={`${LATELY_DAYS} dias`} main={list(active)} lead={<OrbStack ids={active.map((p) => p.id)} />} to={`pessoas/${active[0].id}`} />}
      {quiet.length > 0 && <HomeCapsule label="Sem notícias" note={since(quiet[0].last!, today)} main={list(quiet)} lead={<OrbStack ids={quiet.map((p) => p.id)} />} to={`pessoas/${quiet[0].id}`} />}
      {oldest && <HomeCapsule label="Há mais tempo" note={`desde ${formatShortMonth(oldest.first!)}`} main={name(oldest)} lead={<OrbStack ids={[oldest.id]} />} to={`pessoas/${oldest.id}`} />}
    </div>
  )
}
