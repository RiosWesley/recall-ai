import type { UiDerived, UiJob } from '../../../../../shared/api.ts'
import type { Chat, Message } from '../../../data/directory'
import { kinds } from '../../Processamento/queue'

// What the Conversas screen shows, derived from the stored chats, jobs and messages.

export const monthOf = (iso: string) => iso.slice(0, 7)

/** Inclusive list of 'YYYY-MM' keys from a to b. */
export function monthRange(a: string, b: string): string[] {
  const out: string[] = []
  let [y, m] = a.split('-').map(Number)
  const [ey, em] = b.split('-').map(Number)
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}

export type Fact = UiDerived['facts'][number]
export type TimelineEvent = UiDerived['events'][number]

/** A calendar month of the conversation, the unit summaries are written for. */
export interface Session {
  /** 'YYYY-MM' */
  id: string
  messages: Message[]
  start: string
  end: string
  /** undefined until the month is summarised */
  summary?: string
}

export interface Processing {
  /** 0..100 of the running job, or 0 when only queued */
  pct: number
  label: string
  factsQueued: boolean
}

export interface ChatInfo {
  chat: Chat
  first: string
  last: string
  /** message count per 'YYYY-MM' */
  months: Map<string, number>
  /** the other people, ordered by how much they write */
  people: string[]
  record?: { fileName: string; at: string }
  processing?: Processing
  /** a newer export would very likely add messages: at the last year's pace, at least one is due */
  likelyNew: boolean
}

/** The reader's view: the list info plus every message and what was derived from them. */
export interface ReaderInfo extends ChatInfo {
  messages: Message[]
  messageById: Map<string, Message>
  sessions: Session[]
  facts: Fact[]
  events: TimelineEvent[]
  factsByMessage: Map<string, Fact[]>
  eventsByMessage: Map<string, TimelineEvent[]>
}

const DAY = 86_400_000

function processingOf(chatId: string, jobs: UiJob[]): Processing | undefined {
  // blocked (no key), failed and paused jobs are not "in progress": the reader says so through pending summaries
  const open = jobs.filter((j) => j.chatId === chatId && (j.status === 'queued' || j.status === 'running'))
  if (!open.length) return undefined
  const running = open.find((j) => j.status === 'running')
  return {
    pct: running ? Math.round(running.progress * 100) : 0,
    label: kinds[(running ?? open[0]).kind].label,
    factsQueued: open.some((j) => j.kind === 'extract'),
  }
}

function likelyNew(months: Map<string, number>, last: string, today: string) {
  const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4, 7)}`
  const lastYear = [...months].filter(([m]) => m > yearAgo).reduce((n, [, c]) => n + c, 0)
  const daysSinceLast = Math.floor((Date.parse(today) - Date.parse(last)) / DAY)
  return (lastYear / 365) * daysSinceLast >= 1
}

export function chatInfo(chat: Chat, jobs: UiJob[], today: string): ChatInfo | undefined {
  if (!chat.firstAt || !chat.lastAt) return undefined
  const months = new Map(chat.monthly.map((m) => [m.month, m.count]))
  return {
    chat,
    first: chat.firstAt,
    last: chat.lastAt,
    months,
    people: chat.participants.filter((p) => !p.isSelf).sort((a, b) => b.messages - a.messages).map((p) => p.id),
    record: chat.lastImport ?? undefined,
    processing: processingOf(chat.id, jobs),
    likelyNew: likelyNew(months, chat.lastAt, today),
  }
}

const index = <T,>(items: T[], ids: (t: T) => string[]) => {
  const map = new Map<string, T[]>()
  for (const it of items) for (const id of ids(it)) map.set(id, [...(map.get(id) ?? []), it])
  return map
}

export function readerInfo(info: ChatInfo, messages: Message[], derived: UiDerived | undefined): ReaderInfo {
  const summaries = new Map(derived?.summaries.map((s) => [s.period, s.text]))
  const sessions = [...Map.groupBy(messages, (m) => monthOf(m.at))].map(([id, list]) => ({
    id,
    messages: list,
    start: list[0].at,
    end: list.at(-1)!.at,
    summary: summaries.get(id),
  }))
  const facts = derived?.facts ?? []
  const events = derived?.events ?? []
  return {
    ...info,
    messages,
    messageById: new Map(messages.map((m) => [m.id, m])),
    sessions,
    facts,
    events,
    factsByMessage: index(facts, (f) => f.messageIds),
    eventsByMessage: index(events, (e) => e.messageIds),
  }
}

/** Shared axis for every row of the list: first message ever to today. */
export const axisMonths = (infos: ChatInfo[], today: string) =>
  infos.length ? monthRange(monthOf(infos.map((i) => i.first).sort()[0]), monthOf(today)) : []
