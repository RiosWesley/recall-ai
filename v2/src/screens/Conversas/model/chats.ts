import { data, NOW, USER_ID, type Chat, type ImportRecord, type Message, type PersonFact, type SavedQuestion, type TimelineEvent } from '../../../fixtures/index.ts'
import { summaries } from './summaries.ts'

// Everything the Conversas screen shows is derived here from the fixture.
// Messages are the source of truth; no count is stored.

/** A new period ("sessão") starts after this many days of silence. */
export const SESSION_GAP_DAYS = 30
const DAY = 86_400_000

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

export interface Session {
  /** first message id; summaries are keyed by it */
  id: string
  messages: Message[]
  start: string
  end: string
  /** undefined while the chat is still being processed */
  summary?: string
}

export interface Processing {
  /** 0..100 of the running job, or 0 when only queued */
  pct: number
  label: string
  factsQueued: boolean
}

export interface Freshness {
  /** a newer export would very likely add messages: at the last year's pace, at least one is due */
  likelyNew: boolean
}

export interface ChatInfo {
  chat: Chat
  messages: Message[]
  first: string
  last: string
  /** message count per 'YYYY-MM' */
  months: Map<string, number>
  sessions: Session[]
  /** the other people, ordered by how much they write */
  people: string[]
  record?: ImportRecord
  processing?: Processing
  freshness: Freshness
}

export function splitSessions(messages: Message[], withSummaries: boolean): Session[] {
  const out: Session[] = []
  for (const m of messages) {
    const cur = out.at(-1)
    if (cur && Date.parse(m.at) - Date.parse(cur.end) <= SESSION_GAP_DAYS * DAY) {
      cur.messages.push(m)
      cur.end = m.at
    } else {
      out.push({ id: m.id, messages: [m], start: m.at, end: m.at, summary: withSummaries ? summaries[m.id] : undefined })
    }
  }
  return out
}

function processingOf(chatId: string): Processing | undefined {
  const open = data.jobs.filter((j) => j.chatId === chatId && j.status !== 'concluido')
  if (!open.length) return undefined
  const running = open.find((j) => j.status === 'em-andamento')
  return {
    pct: running ? Math.round(running.progress * 100) : 0,
    label: running?.label ?? open[0].label,
    factsQueued: open.some((j) => j.kind === 'extrair-fatos'),
  }
}

function freshnessOf(messages: Message[]): Freshness {
  const now = Date.parse(NOW)
  const lastYear = messages.filter((m) => now - Date.parse(m.at) <= 365 * DAY).length
  const perMonth = lastYear / 12
  const daysSinceLast = Math.floor((now - Date.parse(messages.at(-1)!.at)) / DAY)
  return { likelyNew: (perMonth / 30.4) * daysSinceLast >= 1 }
}

function infoOf(chat: Chat): ChatInfo {
  const messages = data.messages.filter((m) => m.chatId === chat.id)
  const months = new Map<string, number>()
  const sent = new Map<string, number>()
  for (const m of messages) {
    months.set(monthOf(m.at), (months.get(monthOf(m.at)) ?? 0) + 1)
    sent.set(m.senderId, (sent.get(m.senderId) ?? 0) + 1)
  }
  const processing = processingOf(chat.id)
  return {
    chat,
    messages,
    first: messages[0].at,
    last: messages.at(-1)!.at,
    months,
    sessions: splitSessions(messages, !processing),
    people: chat.memberIds.filter((p) => p !== USER_ID).sort((a, b) => (sent.get(b) ?? 0) - (sent.get(a) ?? 0)),
    record: data.imports.find((r) => r.id === chat.importId),
    processing,
    freshness: freshnessOf(messages),
  }
}

export const chatInfos: ChatInfo[] = data.chats.map(infoOf)
export const chatInfoById = new Map(chatInfos.map((c) => [c.chat.id, c]))

/** Shared axis for every row of the list: first message ever to the fixture's today. */
export const AXIS_MONTHS = monthRange(monthOf(data.messages[0].at), monthOf(NOW))

// What was derived from each message: facts, timeline events, saved answers.
const index = <T,>(items: T[], ids: (t: T) => string[]) => {
  const map = new Map<string, T[]>()
  for (const it of items) for (const id of ids(it)) map.set(id, [...(map.get(id) ?? []), it])
  return map
}
export const factsByMessage = index<PersonFact>(data.facts, (f) => f.evidenceMessageIds)
export const eventsByMessage = index<TimelineEvent>(data.timeline, (e) => e.messageIds)
export const questionsByMessage = index<SavedQuestion>(data.questions, (q) => q.citedMessageIds)

export const derivedCount = (messageId: string) =>
  (factsByMessage.get(messageId)?.length ?? 0) + (eventsByMessage.get(messageId)?.length ?? 0)

export interface Removal {
  messages: number
  /** every source is in this chat: deleted with it */
  factsGone: PersonFact[]
  /** keeps sources from other chats */
  factsWeakened: PersonFact[]
  eventsGone: TimelineEvent[]
  eventsWeakened: TimelineEvent[]
  questions: SavedQuestion[]
  /** people who appear in no other chat */
  peopleGone: string[]
}

export function removalOf(info: ChatInfo): Removal {
  const ids = new Set(info.messages.map((m) => m.id))
  const split = <T,>(items: T[], refs: (t: T) => string[]) => {
    const touched = items.filter((t) => refs(t).some((id) => ids.has(id)))
    return [touched.filter((t) => refs(t).every((id) => ids.has(id))), touched.filter((t) => !refs(t).every((id) => ids.has(id)))]
  }
  const [factsGone, factsWeakened] = split(data.facts, (f) => f.evidenceMessageIds)
  const [eventsGone, eventsWeakened] = split(data.timeline, (e) => e.messageIds)
  return {
    messages: info.messages.length,
    factsGone,
    factsWeakened,
    eventsGone,
    eventsWeakened,
    questions: data.questions.filter((q) => q.citedMessageIds.some((id) => ids.has(id))),
    peopleGone: info.people.filter((p) => !data.chats.some((c) => c.id !== info.chat.id && c.memberIds.includes(p))),
  }
}
