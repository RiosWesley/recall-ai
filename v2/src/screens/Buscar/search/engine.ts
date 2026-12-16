import { chatById, data, messageById, NOW, USER_ID, type Message } from '../../../fixtures/index.ts'
import { norm, terms, wordMatches } from './text'
import { meaningHits } from './meaning'

export type Via = 'palavras' | 'significado'

export interface Filters {
  pessoa?: string
  conversa?: string
  /** YYYY-MM-DD, inclusive */
  de?: string
  ate?: string
  enviou?: 'voce' | 'outros'
}

export interface Hit {
  message: Message
  via: Via
  score: number
  /** meaning hits explain themselves */
  why?: string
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
  passages: Passage[]
  hitCount: number
  byVia: Record<Via, number>
  /** hits with no filter at all, to suggest loosening */
  unfiltered: number
}

// Messages per chat in time order, and each message's position, for context.
const byChat = Map.groupBy(data.messages, (m) => m.chatId)
const position = new Map<string, number>()
for (const list of byChat.values()) list.forEach((m, i) => position.set(m.id, i))

/** The message with `before`/`after` neighbours from the same chat. */
export function contextOf(id: string, before = 1, after = 1): Message[] {
  const list = byChat.get(messageById.get(id)?.chatId ?? '') ?? []
  const i = position.get(id) ?? 0
  return list.slice(Math.max(0, i - before), i + after + 1)
}

const directChatWith = (personId: string) =>
  data.chats.find((c) => c.kind === 'direta' && c.memberIds.includes(personId) && c.memberIds.includes(USER_ID))?.id

function passes(m: Message, f: Filters): boolean {
  if (f.pessoa && m.senderId !== f.pessoa && m.chatId !== directChatWith(f.pessoa)) return false
  if (f.conversa && m.chatId !== f.conversa) return false
  const day = m.at.slice(0, 10)
  if (f.de && day < f.de) return false
  if (f.ate && day > f.ate) return false
  if (f.enviou === 'voce' && m.senderId !== USER_ID) return false
  if (f.enviou === 'outros' && m.senderId === USER_ID) return false
  return true
}

function wordHits(qTerms: string[]): Hit[] {
  const out: Hit[] = []
  for (const m of data.messages) {
    const words = norm(m.text).match(/[\p{L}\p{N}]+/gu) ?? []
    let matched = 0
    let exact = 0
    for (const t of qTerms) {
      const w = words.filter((x) => wordMatches(x, t))
      if (w.length) matched++
      exact += w.filter((x) => x === t).length
    }
    const coverage = matched / qTerms.length
    // multi-word queries need at least half their terms
    if (!matched || (qTerms.length > 1 && coverage < 0.5)) continue
    out.push({ message: m, via: 'palavras', score: coverage * coverage + 0.1 * Math.min(exact, 3) })
  }
  return out
}

/** All hits for a query, words first, then meaning hits the words missed. */
function allHits(qTerms: string[], withMeaning: boolean): Hit[] {
  if (!qTerms.length) return []
  const hits = wordHits(qTerms)
  if (!withMeaning) return hits
  const seen = new Set(hits.map((h) => h.message.id))
  meaningHits(qTerms).forEach((h, i) => {
    if (seen.has(h.id)) return
    const message = messageById.get(h.id)!
    hits.push({ message, via: 'significado', why: h.why, score: 0.85 - i * 0.03 })
  })
  return hits
}

function toPassages(hits: Hit[]): Passage[] {
  const passages: Passage[] = []
  const grouped = Map.groupBy(hits, (h) => h.message.chatId)
  for (const [chatId, list] of grouped) {
    const chat = byChat.get(chatId)!
    list.sort((a, b) => position.get(a.message.id)! - position.get(b.message.id)!)
    let cur: { from: number; to: number; hits: Hit[] } | undefined
    const flush = () => {
      if (!cur) return
      const messages = chat.slice(Math.max(0, cur.from - 1), cur.to + 2)
      passages.push({
        key: cur.hits[0].message.id,
        chatId,
        messages,
        hits: new Map(cur.hits.map((h) => [h.message.id, h])),
        score: Math.max(...cur.hits.map((h) => h.score)),
        at: cur.hits[0].message.at,
      })
    }
    for (const h of list) {
      const p = position.get(h.message.id)!
      // hits two apart share their context message: one passage
      if (cur && p - cur.to <= 2) {
        cur.to = p
        cur.hits.push(h)
      } else {
        flush()
        cur = { from: p, to: p, hits: [h] }
      }
    }
    flush()
  }
  return passages
}

export type Order = 'relevancia' | 'data'

/** `withMeaning: false` is the instant word pass shown while the meaning pass is still running. */
export function search(query: string, filters: Filters, order: Order = 'relevancia', withMeaning = true): SearchResult {
  const qTerms = terms(query)
  const hits = allHits(qTerms, withMeaning)
  const kept = hits.filter((h) => passes(h.message, filters))
  const passages = toPassages(kept).sort((a, b) => (order === 'data' ? b.at.localeCompare(a.at) : b.score - a.score || b.at.localeCompare(a.at)))
  return {
    terms: qTerms,
    passages,
    hitCount: kept.length,
    byVia: { palavras: kept.filter((h) => h.via === 'palavras').length, significado: kept.filter((h) => h.via === 'significado').length },
    unfiltered: hits.length,
  }
}

/** Period presets, as de/ate pairs computed from the fixture's today. */
const daysAgo = (n: number) => new Date(Date.parse(NOW) - n * 86_400_000).toISOString().slice(0, 10)
export const periods = [
  { id: 'tudo', label: 'Qualquer data', de: undefined, ate: undefined },
  { id: '90d', label: 'Últimos 90 dias', de: daysAgo(90), ate: undefined },
  { id: '12m', label: 'Últimos 12 meses', de: daysAgo(365), ate: undefined },
  { id: '2025', label: '2025', de: '2025-01-01', ate: '2025-12-31' },
  { id: '2024', label: '2024', de: '2024-01-01', ate: '2024-12-31' },
] as const

export const chatName = (id: string) => chatById.get(id)?.name ?? ''

/** Where a message lives in Conversas. */
export const conversaPath = (chatId: string, messageId: string) => `/conversas/${chatId}?m=${messageId}`
