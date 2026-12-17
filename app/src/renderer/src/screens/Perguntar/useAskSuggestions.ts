import { useMemo } from 'react'
import { chats, today, useDirectory } from '../../data/directory'
import { useIpc } from '../../data/useIpc'
import { askSuggestions } from './suggestions'

/** The start screen's questions, from people, moments and groups that are stored. */
export function useAskSuggestions() {
  useDirectory()
  const people = useIpc('people:list', [{}], ['data:changed'])
  const timeline = useIpc('timeline:get', [], ['data:changed'])
  const ready = Boolean(people.data && timeline.data)
  const suggestions = useMemo(
    () =>
      askSuggestions({
        people: people.data?.people ?? [],
        events: timeline.data?.events ?? [],
        groups: chats.filter((c) => c.kind === 'grupo').map((c) => ({ id: c.id, name: c.name })),
        today,
      }),
    [people.data, timeline.data],
  )
  return { suggestions, ready }
}
