import { useMemo } from 'react'
import { chats, today, useDirectory } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import { splitEvents, suggestQuestions } from './model'

/** Questions built around what is stored (people, events, groups), for any screen that invites one. */
export function useSuggestedQuestions(limit = 4): string[] {
  useDirectory()
  const people = useIpc('people:list', [{}], ['data:changed'])
  const timeline = useIpc('timeline:get', [], ['data:changed'])
  return useMemo(() => {
    const events = splitEvents(timeline.data?.events ?? [], today)
    const names = [...(people.data?.people ?? [])].filter((p) => !p.isSelf).sort((a, b) => b.messages - a.messages).map((p) => p.name)
    return suggestQuestions(
      { people: names, upcoming: events.upcoming.map((e) => e.title), past: events.past.map((e) => e.title), groups: chats.filter((c) => c.kind === 'grupo').map((c) => c.name) },
      limit,
    )
  }, [people.data, timeline.data, limit])
}
