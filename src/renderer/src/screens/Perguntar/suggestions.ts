// Questions to start from, grouped by what they are about. Pure: built only from what is stored.
import type { UiEvent, UiPerson } from '../../../../shared/api.ts'
import { isPhone, splitEvents } from '../Inicio/model'

export interface PersonAsk {
  personId: string
  name: string
  /** short label shown beside the name, and the full question it asks */
  asks: { label: string; question: string }[]
}

export interface MomentAsk {
  id: string
  date: string
  upcoming: boolean
  question: string
}

export interface GroupAsk {
  chatId: string
  question: string
}

export interface AskSuggestions {
  people: PersonAsk[]
  moments: MomentAsk[]
  groups: GroupAsk[]
}

export interface SuggestionSources {
  people: UiPerson[]
  events: UiEvent[]
  groups: { id: string; name: string }[]
  today: string
}

const LIMITS = { people: 3, upcoming: 2, moments: 3, groups: 2 }

/** People you hear from most (one per name: two "Ana"s would ask the same thing), the soonest and latest moments, the groups. */
export function askSuggestions({ people, events, groups, today }: SuggestionSources): AskSuggestions {
  const seen = new Set<string>()
  const named = [...people]
    .filter((p) => !p.isSelf && p.name.trim() && !isPhone(p.name))
    .sort((a, b) => b.messages - a.messages)
    .filter((p) => !seen.has(p.name.toLowerCase()) && !!seen.add(p.name.toLowerCase()))
    .slice(0, LIMITS.people)

  const { upcoming, past } = splitEvents(events, today)
  const titles = new Set<string>()
  const once = (e: UiEvent) => !titles.has(e.title) && !!titles.add(e.title)
  const soon = upcoming.filter(once).slice(0, LIMITS.upcoming)
  const moments = [
    ...soon.map((e) => ({ id: e.id, date: e.date, upcoming: true, question: `O que já foi combinado sobre “${e.title}”?` })),
    ...past.filter(once).slice(0, LIMITS.moments - soon.length).map((e) => ({ id: e.id, date: e.date, upcoming: false, question: `O que foi dito sobre “${e.title}”?` })),
  ]

  return {
    people: named.map((p) => ({
      personId: p.id,
      name: p.name,
      asks: [
        { label: 'Novidades', question: `O que ${p.name} me contou por último?` },
        { label: 'Última conversa', question: `Quando falei com ${p.name} pela última vez?` },
      ],
    })),
    moments,
    groups: groups.slice(0, LIMITS.groups).map((g) => ({ chatId: g.id, question: `Quais foram os últimos assuntos em ${g.name}?` })),
  }
}

export const isEmpty = (s: AskSuggestions) => !s.people.length && !s.moments.length && !s.groups.length
