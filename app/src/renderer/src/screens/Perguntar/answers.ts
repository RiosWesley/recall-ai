import type { UiAnswer, UiSegment } from '../../../../shared/api.ts'
import { useSyncExternalStore } from 'react'
import type { Message } from '../../data/directory'

// Answers come from the main process: retrieval in code, one LLM call that must cite or refuse.

export type Segment = UiSegment

export type Answer = UiAnswer & { question: string; askedAt: string }

/** Every message an answer has shown, so cards and citations resolve synchronously. */
export const known = new Map<string, Message>()
export const remember = (messages: Message[]) => messages.forEach((m) => known.set(m.id, m))

/**
 * Questions asked in this session, newest first.
 * ponytail: kept in memory only; saved questions need their own table and come with the next milestone.
 */
let history: Answer[] = []
const listeners = new Set<() => void>()
export const recorded = (question: string) => history.find((a) => a.question === question)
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
