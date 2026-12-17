import { useMemo, useState } from 'react'
import type { UiPerson } from '../../../../shared/api.ts'
import { recall } from '../../data/bridge'
import { chatName, personById } from '../../data/directory'
import { errorText } from '../../data/useIpc'
import { navigate } from '../../router/useHashRoute'

/** Something the user just decided, shown on the sheet with its way back. */
export interface Decision {
  id: string
  /** the sheet it shows on */
  personId: string
  text: string
  revert: () => Promise<unknown>
}

export interface Actions {
  join(a: UiPerson, b: UiPerson): void
  dismiss(a: UiPerson, b: UiPerson, pair: [number, number]): void
  separate(person: UiPerson, participantId: string): void
  rename(person: UiPerson, name: string): void
  undo(d: Decision): void
}

let seq = 0

/**
 * Joins, separations and names: each one waits for the user's click, goes to the main
 * process, and leaves a note with "Desfazer". The main process announces the change, so
 * the directory and every open list reload by themselves.
 */
export function usePeopleActions() {
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [error, setError] = useState<string | null>(null)
  const note = (d: Omit<Decision, 'id'>) => setDecisions((all) => [...all, { ...d, id: `d${++seq}` }])
  const run = (p: Promise<unknown>) => p.then(() => setError(null), (e: unknown) => setError(errorText(e)))

  const actions = useMemo<Actions>(
    () => ({
      join(a, b) {
        run(
          recall.invoke('people:join', a.id, b.id).then(({ personId, undo }) => {
            navigate(`/pessoas/${personId}`)
            note({
              personId,
              text: a.name === b.name ? 'Agora são uma pessoa só' : `${b.name} e ${a.name} agora são uma pessoa só`,
              revert: () => recall.invoke('people:undoJoin', undo).then(() => navigate(`/pessoas/${a.id}`)),
            })
          }),
        )
      },
      dismiss(a, b, pair) {
        run(
          recall.invoke('people:dismiss', pair).then(() =>
            note({ personId: a.id, text: `${a.name} e ${b.name} continuam como pessoas diferentes`, revert: () => recall.invoke('people:undismiss', pair) }),
          ),
        )
      },
      separate(person, participantId) {
        const chat = chatName(personById.get(participantId)?.chatId ?? '')
        run(
          recall.invoke('people:separate', participantId).then(() =>
            note({ personId: person.id, text: `${chat} não conta mais como ${person.name}`, revert: () => recall.invoke('people:join', person.id, participantId) }),
          ),
        )
      },
      rename(person, name) {
        run(recall.invoke('people:name', person.id, name).then((id) => id !== person.id && navigate(`/pessoas/${id}`)))
      },
      undo(d) {
        run(d.revert().then(() => setDecisions((all) => all.filter((x) => x.id !== d.id))))
      },
    }),
    [],
  )
  return { decisions, actions, error }
}
