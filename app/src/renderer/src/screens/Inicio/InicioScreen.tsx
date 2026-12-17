import { useMemo, useState } from 'react'
import { chats, today, useDirectory } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import { PeopleCluster } from './PeopleCluster'
import { FeaturedMemory } from './FeaturedMemory'
import { RecentImport } from './RecentImport'
import { PeoplePulse } from './PeoplePulse'
import { PendingMerge } from './PendingMerge'
import { SuggestedQuestions } from './SuggestedQuestions'
import { InicioEmpty } from './InicioEmpty'
import { capital, onThisDay } from './model'
import './InicioScreen.css'

const sixtyDaysAgo = () => {
  const d = new Date(`${today}T12:00:00`)
  d.setDate(d.getDate() - 60)
  return d.toISOString().slice(0, 10)
}

/** Route: #/inicio. Built only from what is stored: people, their counts, events, facts, imports, past questions. */
export function InicioScreen() {
  useDirectory()
  if (!chats.length) return <InicioEmpty />
  return <InicioHome />
}

function InicioHome() {
  const all = useIpc('people:list', [{}], ['data:changed'])
  const lately = useIpc('people:list', [{ since: sixtyDaysAgo() }], ['data:changed'])
  const timeline = useIpc('timeline:get', [], ['data:changed'])
  const imports = useIpc('import:history', [], ['data:changed'])
  const asked = useIpc('asked:list', [])
  const home = useIpc('home:get', [today], ['data:changed'])

  const others = useMemo(() => all.data?.people.filter((p) => !p.isSelf) ?? [], [all.data])
  const remembered = useMemo(() => {
    if (!timeline.data) return []
    return onThisDay(timeline.data.events, new Map(timeline.data.messages.map((m) => [m.id, m])), today)
  }, [timeline.data])
  // the person of the day: someone in a moment from this week in an earlier year, else whoever you hear from most
  const lead = others.find((p) => remembered.some((r) => r.event.personIds.includes(p.id)))
  const cluster = useMemo(() => (lead ? [lead, ...others.filter((p) => p !== lead)] : others), [lead, others])
  const [chosen, setChosen] = useState<string>()
  const selected = cluster.find((p) => p.id === chosen) ?? cluster[0]
  const detail = useIpc('people:get', [selected?.id ?? ''], ['data:changed'])

  const suggestion = all.data?.suggestions[0]
  const pair = suggestion && { a: others.find((p) => p.id === suggestion.keep), b: others.find((p) => p.id === suggestion.join) }
  const day = capital(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${today}T12:00:00`)))
  const run = imports.data?.[0]
  const merge = pair?.a && pair.b ? { a: pair.a, b: pair.b } : undefined
  // the last column holds three rows, like the others
  const questions = asked.data?.slice(0, merge ? 2 : 3).map((a) => a.question) ?? []
  const nameHints = useMemo(() => new Map(home.data?.about.map((a) => [a.personId, a.nameHint])), [home.data])

  return (
    <div className="inicio">
      <div className="inicio__inner">
        <section className="inicio__hero" aria-label="Lembranças">
          {cluster.length > 0 && selected ? <PeopleCluster people={cluster} selectedId={selected.id} onSelect={setChosen} /> : <div />}
          <div className="inicio__story">
            <p className="t-label">{day}</p>
            <h1 className="t-display">Lembranças</h1>
            {selected && (
              <FeaturedMemory
                key={selected.id}
                person={selected}
                detail={detail.data ?? undefined}
                remembered={remembered.find((r) => r.event.personIds.includes(selected.id))}
              />
            )}
          </div>
        </section>

        <div className="inicio__band">
          <PeoplePulse lately={lately.data?.people.filter((p) => !p.isSelf) ?? []} all={others} nameHints={nameHints} />
          {run && <RecentImport run={run} events={timeline.data?.events ?? []} />}
          {(merge || questions.length > 0) && (
            <div className="inicio__side">
              {merge && <PendingMerge a={merge.a} b={merge.b} more={(all.data?.suggestions.length ?? 1) - 1} />}
              {questions.length > 0 && <SuggestedQuestions questions={questions} />}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
