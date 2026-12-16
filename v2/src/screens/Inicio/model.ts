import { chatById, data, messageById, NOW, USER_ID, type Person } from '../../fixtures/index.ts'
import { moments, type Moment } from '../LinhaDoTempo/moments'

// Everything on Início is derived from messages and the fixture records.

const DAY = 86_400_000
const now = Date.parse(NOW)
const nowYear = Number(NOW.slice(0, 4))
/** "neste dia" looks a few days either side of today, in earlier years */
const WINDOW_DAYS = 6

export interface Remembered {
  moment: Moment
  yearsAgo: number
  /** the source message that falls closest to today's date */
  anchorId: string
}

/** Moments with a source message within WINDOW_DAYS of today's day and month, in past years. */
export function onThisDay(): Remembered[] {
  const out: Remembered[] = []
  for (const moment of moments) {
    let best: { id: string; dist: number; years: number } | null = null
    for (const id of moment.messageIds) {
      const at = messageById.get(id)!.at
      const years = nowYear - Number(at.slice(0, 4))
      if (years < 1) continue
      const shifted = Date.parse(`${nowYear}${at.slice(4, 10)}T12:00:00`)
      const dist = Math.abs(shifted - now) / DAY
      if (dist <= WINDOW_DAYS && (!best || dist < best.dist)) best = { id, dist, years }
    }
    if (best) out.push({ moment, yearsAgo: best.years, anchorId: best.id })
  }
  return out.sort((a, b) => a.yearsAgo - b.yearsAgo)
}

/** Most recent moments, newest first, excluding the ones already remembered. */
export function recentMoments(exclude: Set<string>, count = 4): Moment[] {
  return [...moments].reverse().filter((m) => !exclude.has(m.id)).slice(0, count)
}

const people = data.people.filter((p) => !p.isUser)

function lastMessageAt(personId: string): string | undefined {
  for (let i = data.messages.length - 1; i >= 0; i--) if (data.messages[i].senderId === personId) return data.messages[i].at
}

/** People who wrote most in the last 60 days. */
export function activeLately(count = 4): { person: Person; messages: number }[] {
  const since = new Date(now - 60 * DAY).toISOString().slice(0, 10)
  const tally = new Map<string, number>()
  for (const m of data.messages) if (m.at >= since && m.senderId !== USER_ID) tally.set(m.senderId, (tally.get(m.senderId) ?? 0) + 1)
  return [...tally]
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([id, n]) => ({ person: people.find((p) => p.id === id)!, messages: n }))
}

/** People with real history (3+ messages) whose last message is the oldest. */
export function quietLately(count = 4): { person: Person; lastAt: string }[] {
  return people
    .map((person) => ({ person, lastAt: lastMessageAt(person.id), sent: data.messages.filter((m) => m.senderId === person.id).length }))
    .filter((x): x is { person: Person; lastAt: string; sent: number } => Boolean(x.lastAt) && x.sent >= 3)
    .sort((a, b) => a.lastAt.localeCompare(b.lastAt))
    .slice(0, count)
}

/** The last import and what it brought: people seen nowhere else, moments sourced from it. */
export function lastImport() {
  const record = [...data.imports].sort((a, b) => b.importedAt.localeCompare(a.importedAt))[0]
  const chat = chatById.get(record.chatId)!
  const others = data.chats.filter((c) => c.id !== chat.id)
  const newPeople = chat.memberIds.filter((id) => id !== USER_ID && !others.some((c) => c.memberIds.includes(id)))
  const newMoments = moments.filter((m) => m.messageIds.some((id) => messageById.get(id)!.chatId === chat.id))
  return { record, chat, newPeople, newMoments }
}

export const pendingMerge = () => data.merges.find((m) => m.status === 'pendente' && m.confidence >= 0.5)

/** Questions the archive can answer, each grounded in messages that exist. */
export const suggestedQuestions = [
  'Quando vence o contrato do apartamento?',
  'O que o Thiago não pode comer?',
  'A que horas é o Natal na casa da minha mãe?',
]
