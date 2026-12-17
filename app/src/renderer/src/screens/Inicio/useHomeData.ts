import { useMemo } from 'react'
import { today } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import { onThisDay, rankPeople, splitEvents } from './model'

/** "lately" on Início: who wrote in the last 60 days */
const LATELY_DAYS = 60

const daysAgo = (n: number) => {
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

/** Everything Início reads, shaped for its sections. Stored data only; each list is empty until its call answers. */
export function useHomeData() {
  const all = useIpc('people:list', [{}], ['data:changed'])
  const lately = useIpc('people:list', [{ since: daysAgo(LATELY_DAYS) }], ['data:changed'])
  const timeline = useIpc('timeline:get', [], ['data:changed'])
  const home = useIpc('home:get', [today], ['data:changed'])
  const imports = useIpc('import:history', [], ['data:changed'])
  const asked = useIpc('asked:list', [])
  const jobs = useIpc('jobs:list', [], ['jobs:changed', 'data:changed'])
  const overview = useIpc('app:overview', [], ['data:changed'])

  const people = useMemo(() => rankPeople(all.data?.people ?? [], lately.data?.people ?? []), [all.data, lately.data])
  const events = useMemo(() => splitEvents(timeline.data?.events ?? [], today), [timeline.data])
  const eventMessages = useMemo(() => new Map(timeline.data?.messages.map((m) => [m.id, m])), [timeline.data])
  const remembered = useMemo(() => onThisDay(timeline.data?.events ?? [], eventMessages, today), [timeline.data, eventMessages])
  const about = useMemo(() => new Map(home.data?.about.map((a) => [a.personId, a])), [home.data])

  return {
    people,
    everyone: all.data?.people ?? [],
    /** everyone but you who wrote in the recent period; `scoped` counts those messages */
    lately: lately.data?.people.filter((p) => !p.isSelf) ?? [],
    suggestions: all.data?.suggestions ?? [],
    events,
    eventMessages,
    remembered,
    about,
    changes: home.data?.changes ?? [],
    onThisDay: home.data?.onThisDay ?? [],
    monthly: timeline.data?.monthly ?? [],
    lastImport: imports.data?.[0],
    asked: asked.data ?? [],
    jobs: jobs.data ?? [],
    overview: overview.data,
    /** the calls that decide whether anything was extracted have answered */
    ready: Boolean(timeline.data && home.data && all.data),
    /** chats are in, but no fact, event or text about anyone is stored yet */
    bare: Boolean(timeline.data && home.data) && !timeline.data!.events.length && !home.data!.about.length && !home.data!.changes.length,
  }
}

export type HomeData = ReturnType<typeof useHomeData>
