// What Início derives from stored data. Pure: no clock, no DOM, no IPC (today is passed in).
import type { UiEvent, UiMessage, UiPerson } from '../../../../shared/api.ts'

/** "neste dia" looks a few days either side of today, in earlier years */
const WINDOW_DAYS = 6
const DAY = 86_400_000
const noon = (date: string) => Date.parse(`${date.slice(0, 10)}T12:00:00Z`)

export interface Remembered {
  event: UiEvent
  yearsAgo: number
  /** the source message that falls closest to today's date */
  anchorId: string
}

/** Stored events with a source message within WINDOW_DAYS of today's day and month, in past years. */
export function onThisDay(events: UiEvent[], messages: Map<string, Pick<UiMessage, 'at'>>, today: string): Remembered[] {
  const nowYear = Number(today.slice(0, 4))
  const now = noon(today)
  const out: Remembered[] = []
  for (const event of events) {
    let best: { id: string; dist: number; years: number } | null = null
    for (const id of event.messageIds) {
      const at = messages.get(id)?.at
      if (!at) continue
      const years = nowYear - Number(at.slice(0, 4))
      if (years < 1) continue
      const dist = Math.abs(noon(`${nowYear}${at.slice(4, 10)}`) - now) / DAY
      if (dist <= WINDOW_DAYS && (!best || dist < best.dist)) best = { id, dist, years }
    }
    if (best) out.push({ event, yearsAgo: best.years, anchorId: best.id })
  }
  return out.sort((a, b) => a.yearsAgo - b.yearsAgo)
}

export const yearsAgo = (n: number) => (n === 1 ? 'Nesta semana, há um ano' : `Nesta semana, há ${n} anos`)
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Events dated today or later (soonest first) and the ones already past (latest first). */
export function splitEvents(events: UiEvent[], today: string) {
  const byDate = (a: UiEvent, b: UiEvent) => a.date.localeCompare(b.date) || Number(a.id) - Number(b.id)
  return {
    upcoming: events.filter((e) => e.date >= today).sort(byDate),
    past: events.filter((e) => e.date < today).sort((a, b) => byDate(b, a)),
  }
}

/** How far ahead a date is, in the words a person would use: "hoje", "amanhã", "em 2 dias", "em 3 semanas". */
export function until(date: string, today: string): string {
  const days = Math.round((noon(date) - noon(today)) / DAY)
  if (days <= 0) return 'hoje'
  if (days === 1) return 'amanhã'
  if (days < 14) return `em ${days} dias`
  if (days < 60) return `em ${Math.round(days / 7)} semanas`
  const months = Math.round(days / 30.4)
  return months < 12 ? `em ${months} meses` : months < 18 ? 'em um ano' : `em ${Math.round(months / 12)} anos`
}

/** How long ago a date was, counted in calendar days from `today` (never from the clock): "hoje", "ontem", "há 5 dias", "há 3 meses". */
export function since(date: string, today: string): string {
  const days = Math.round((noon(today) - noon(date)) / DAY)
  if (days <= 0) return 'hoje'
  if (days === 1) return 'ontem'
  if (days < 31) return `há ${days} dias`
  const months = (Number(today.slice(0, 4)) - Number(date.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(date.slice(5, 7)) - (today.slice(8, 10) < date.slice(8, 10) ? 1 : 0)
  if (months < 12) return months <= 1 ? 'há 1 mês' : `há ${months} meses`
  const years = Math.floor(months / 12)
  return years === 1 ? 'há um ano' : `há ${years} anos`
}

export const greeting = (hour: number) => (hour < 5 ? 'Boa noite' : hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite')

/** Every month from the first to the last with messages, quiet months included as zero. */
export function monthSeries(monthly: { month: string; count: number }[]): { month: string; count: number }[] {
  if (!monthly.length) return []
  const counts = new Map(monthly.map((m) => [m.month, m.count]))
  const months = [...counts.keys()].sort()
  const out: { month: string; count: number }[] = []
  let [y, m] = months[0].split('-').map(Number)
  const last = months[months.length - 1]
  for (;;) {
    const month = `${y}-${String(m).padStart(2, '0')}`
    out.push({ month, count: counts.get(month) ?? 0 })
    if (month >= last) return out
    if (++m > 12) (m = 1), y++
  }
}

/** Whoever wrote most in the recent period first, then by everything they ever wrote. */
export function rankPeople(all: UiPerson[], lately: UiPerson[]): UiPerson[] {
  const recent = new Map(lately.map((p) => [p.id, p.scoped]))
  return all.filter((p) => !p.isSelf).sort((a, b) => (recent.get(b.id) ?? 0) - (recent.get(a.id) ?? 0) || b.messages - a.messages)
}

/** a contact saved only as a phone number has no name to put in a question */
export const isPhone = (name: string) => /^[\d\s+()\- ‎‏‪-‮]+$/.test(name)

export interface QuestionSources {
  /** names of people, most present first */
  people: string[]
  /** titles of events still to come, soonest first */
  upcoming: string[]
  /** titles of past events, latest first */
  past: string[]
  /** names of group chats */
  groups: string[]
}

/**
 * Questions worth asking, each built around something that is stored: a person, an event, a group.
 * The words around the name are fixed; the app claims nothing about what the answer will be.
 */
export function suggestQuestions(src: QuestionSources, limit = 4): string[] {
  const names = [...new Set(src.people.filter((n) => n.trim() && !isPhone(n)))]
  const out = [
    src.upcoming[0] && `O que já foi combinado sobre “${src.upcoming[0]}”?`,
    names[0] && `O que ${names[0]} me contou por último?`,
    src.past[0] && `O que foi dito sobre “${src.past[0]}”?`,
    src.groups[0] && `Quais foram os últimos assuntos em ${src.groups[0]}?`,
    names[1] && `Quando falei com ${names[1]} pela última vez?`,
    names[2] && `O que ${names[2]} me contou por último?`,
  ]
  return out.filter((q): q is string => Boolean(q)).slice(0, limit)
}

/** someone has "gone quiet" after this many days without a message */
export const QUIET_DAYS = 45
/** fewer messages than this is not a history that could go quiet */
const QUIET_MIN_MESSAGES = 3

/** People with a real history whose last message is at least `days` old, longest silence first. */
export function goneQuiet<P extends Pick<UiPerson, 'messages' | 'last'>>(people: P[], today: string, days = QUIET_DAYS): P[] {
  const now = noon(today)
  return people
    .filter((p) => p.messages >= QUIET_MIN_MESSAGES && p.last && (now - noon(p.last)) / DAY >= days)
    .sort((a, b) => a.last!.localeCompare(b.last!))
}

/** The name to show: a contact saved only as a number takes the name the facts give it, when there is one. */
export const displayName = (name: string, nameHint?: string | null) => (isPhone(name) && nameHint?.trim()) || name
