import type { Message } from '../../data/directory'
import type { UiEvent } from '../../../../shared/api.ts'

/** "neste dia" looks a few days either side of today, in earlier years */
const WINDOW_DAYS = 6
const DAY = 86_400_000

export interface Remembered {
  event: UiEvent
  yearsAgo: number
  /** the source message that falls closest to today's date */
  anchorId: string
}

/** Stored events with a source message within WINDOW_DAYS of today's day and month, in past years. */
export function onThisDay(events: UiEvent[], messages: Map<string, Message>, today: string): Remembered[] {
  const nowYear = Number(today.slice(0, 4))
  const now = Date.parse(`${today}T12:00:00`)
  const out: Remembered[] = []
  for (const event of events) {
    let best: { id: string; dist: number; years: number } | null = null
    for (const id of event.messageIds) {
      const at = messages.get(id)?.at
      if (!at) continue
      const years = nowYear - Number(at.slice(0, 4))
      if (years < 1) continue
      const dist = Math.abs(Date.parse(`${nowYear}${at.slice(4, 10)}T12:00:00`) - now) / DAY
      if (dist <= WINDOW_DAYS && (!best || dist < best.dist)) best = { id, dist, years }
    }
    if (best) out.push({ event, yearsAgo: best.years, anchorId: best.id })
  }
  return out.sort((a, b) => a.yearsAgo - b.yearsAgo)
}

export const yearsAgo = (n: number) => (n === 1 ? 'Nesta semana, há um ano' : `Nesta semana, há ${n} anos`)
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
