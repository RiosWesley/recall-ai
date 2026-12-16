import { useEffect, useState } from 'react'
import type { UiAskEvent } from '../../../../shared/api.ts'
import { recall } from '../../data/bridge'
import { historyLoaded, known, record, recorded, remember, sourcesOf, useHistory, type Answer } from './answers'

export type Phase = 'lendo' | 'escrevendo' | 'pronta'

export interface AskState {
  phase: Phase
  /** messages handed to the model as context */
  reading: number
  /** the answer as it streams, citation markers hidden */
  draft: string
  answer?: Answer
  error?: string
}

const start = (q: string): AskState => {
  const done = recorded(q)
  return done ? { phase: 'pronta', reading: 0, draft: '', answer: done } : { phase: 'lendo', reading: 0, draft: '' }
}

/** Asks once per question (a question answered before, saved or this session, opens finished) and follows its events. */
export function useAsk(question: string): AskState {
  const [state, setState] = useState(() => ({ q: question, ...start(question) }))
  const current = state.q === question ? state : { q: question, ...start(question) }
  // the saved questions arrive once, shortly after start; nothing is asked before they do
  useHistory()
  const ready = historyLoaded

  // a saved answer cites messages this session has not seen yet: fetch them, then draw
  const answer = current.answer
  useEffect(() => {
    // a count reads every counted message (per chat, first and last); other answers show their first sources
    const ids = !answer ? [] : answer.kind === 'contagem' ? answer.messageIds : sourcesOf(answer).slice(0, 40)
    const missing = ids.filter((id) => !known.has(id))
    if (!missing.length) return
    let live = true
    recall.invoke('messages:get', missing).then((m) => {
      remember(m)
      if (live) setState((s) => ({ ...s }))
    })
    return () => {
      live = false
    }
  }, [answer])

  useEffect(() => {
    if (!ready) return
    if (recorded(question)) return setState({ q: question, ...start(question) })
    setState({ q: question, ...start(question) })
    let askId: string | undefined
    let live = true
    // events can arrive before the id does; keep them until it is known
    const early: { askId: string; event: UiAskEvent }[] = []
    const apply = (event: UiAskEvent) => {
      if (!live) return
      if (event.type === 'phase') setState((s) => ({ ...s, phase: event.phase }))
      else if (event.type === 'sources') {
        remember(event.messages)
        setState((s) => ({ ...s, reading: event.messages.length }))
      } else if (event.type === 'delta') setState((s) => ({ ...s, phase: 'escrevendo', draft: s.draft + event.text }))
      else if (event.type === 'error') setState((s) => ({ ...s, phase: 'pronta', error: event.message }))
      else {
        remember(event.messages)
        const answer = { ...event.answer, question, askedAt: new Date().toISOString() } as Answer
        record(answer)
        setState((s) => ({ ...s, phase: 'pronta', answer }))
      }
    }
    const off = recall.on('ask:event', (e) => (askId ? e.askId === askId && apply(e.event) : early.push(e)))
    // started a tick later so a mount that is immediately undone (StrictMode in dev) never spends a model call
    const timer = setTimeout(() =>
      recall.invoke('ask:start', question, {}).then(
        (id) => {
          askId = id
          early.filter((e) => e.askId === id).forEach((e) => apply(e.event))
        },
        (err: unknown) => apply({ type: 'error', message: err instanceof Error ? err.message : String(err) }),
      ),
    )
    return () => {
      live = false
      clearTimeout(timer)
      off()
    }
  }, [question, ready])

  return { ...current, draft: current.draft.replace(/\s*\[m\d+\]/g, '') }
}
