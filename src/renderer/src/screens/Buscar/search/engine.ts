import type { Semantic, UiFilters, UiSearchResult, Via } from '../../../../../shared/api.ts'
import type { Message } from '../../../data/directory'

// The search itself runs in the main process (FTS5 + embeddings, fused with RRF).
// This shapes its answer for the screen.

export type { Semantic, Via }
export type Filters = UiFilters
export type Order = 'relevancia' | 'data'

export interface Hit {
  message: Message
  via: Via
}

/** Consecutive messages of one chat: the hits plus one message of context each side. */
export interface Passage {
  key: string
  chatId: string
  messages: Message[]
  hits: Map<string, Hit>
  score: number
  /** time of the first hit */
  at: string
}

export interface SearchResult {
  terms: string[]
  readFilters: Filters
  passages: Passage[]
  hitCount: number
  byVia: Record<Via, number>
  /** hits with no filter at all, to suggest loosening */
  unfiltered: number
  semantic: Semantic
}

export function toResult(r: UiSearchResult): SearchResult {
  const byId = new Map(r.messages.map((m) => [m.id, m]))
  return {
    ...r,
    passages: r.passages.map((p) => ({
      key: p.key,
      chatId: p.chatId,
      score: p.score,
      at: p.at,
      messages: p.messageIds.flatMap((id) => byId.get(id) ?? []),
      hits: new Map(p.hits.flatMap((h) => (byId.has(h.id) ? [[h.id, { message: byId.get(h.id)!, via: h.via }] as const] : []))),
    })),
  }
}

/** Period presets, as de/ate pairs from today ('YYYY-MM-DD'). */
export function periods(today: string) {
  const daysAgo = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10)
  const year = Number(today.slice(0, 4))
  return [
    { id: 'tudo', label: 'Qualquer data', de: undefined, ate: undefined },
    { id: '90d', label: 'Últimos 90 dias', de: daysAgo(90), ate: undefined },
    { id: '12m', label: 'Últimos 12 meses', de: daysAgo(365), ate: undefined },
    { id: 'ano', label: String(year), de: `${year}-01-01`, ate: `${year}-12-31` },
    { id: 'ano-1', label: String(year - 1), de: `${year - 1}-01-01`, ate: `${year - 1}-12-31` },
  ]
}

/** Where a message lives in Conversas. */
export const conversaPath = (chatId: string, messageId: string) => `/conversas/${chatId}?m=${messageId}`
