import type { UiAnswer, UiSegment } from '../../../../shared/api.ts'
import { useSyncExternalStore } from 'react'
import type { Message } from '../../data/directory'
import { recall } from '../../data/bridge'

// Answers come from the main process: retrieval in code, one LLM call that must cite or refuse.

export type Segment = UiSegment

export type Answer = UiAnswer & { question: string; askedAt: string }

/** Every message an answer has shown, so cards and citations resolve synchronously. */
export const known = new Map<string, Message>()
export const remember = (messages: Message[]) => messages.forEach((m) => known.set(m.id, m))

/**
 * Questions asked, newest first. The main process saves each answer as it finishes,
 * so this list starts from what was saved and grows with what is asked now.
 */
let history: Answer[] = []
/** false until the saved questions arrive: before that, an old question must not be asked again */
export let historyLoaded = false
const listeners = new Set<() => void>()
export const recorded = (question: string) => history.find((a) => a.question === question)

recall.invoke('asked:list').then(
  (saved) => {
    const asked = new Set(history.map((a) => a.question))
    history = [...history, ...saved.filter((s) => !asked.has(s.question)).map((s) => ({ ...s.answer, question: s.question, askedAt: s.askedAt }) as Answer)]
    historyLoaded = true
    listeners.forEach((l) => l())
  },
  () => {
    historyLoaded = true
    listeners.forEach((l) => l())
  },
)
export function record(a: Answer) {
  history = [a, ...history.filter((x) => x.question !== a.question)]
  listeners.forEach((l) => l())
}
/** Re-renders the caller when a question is answered. */
export const useHistory = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => history,
  )

/** Source ids in order of first citation; their index + 1 is the citation number. */
export function sourcesOf(a: Answer): string[] {
  if (a.kind === 'resposta') return [...new Set(a.segments.flatMap((s) => s.cites))]
  if (a.kind === 'contagem' || a.kind === 'proximas') return a.messageIds
  return []
}

export const plainText = (a: Answer): string => (a.kind === 'resposta' ? a.segments.map((s) => s.text).join('') : '')
