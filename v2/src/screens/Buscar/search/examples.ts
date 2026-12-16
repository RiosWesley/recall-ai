// What the empty search shows. Counts are computed live, so they never lie.
import { messageById } from '../../../fixtures/index.ts'
import { search } from './engine'
import { topics } from './meaning'

export const recentSearches = [
  { q: 'camarão', at: '2026-12-12T20:40:00' },
  { q: 'pressão', at: '2026-12-10T19:30:00' },
  { q: 'contrato', at: '2026-11-25T11:20:00' },
  { q: 'Tiradentes', at: '2026-10-02T18:05:00' },
]

export const exampleSearches = ['aquela receita', 'mudança', 'bebê', 'dor na canela']

// Dev check: every suggested query finds something and the meaning map cites real messages.
if (import.meta.env.DEV) {
  for (const q of [...recentSearches.map((r) => r.q), ...exampleSearches]) console.assert(search(q, {}).hitCount > 0, `example finds nothing: ${q}`)
  for (const t of topics) for (const h of t.hits) console.assert(messageById.has(h.id), `meaning map: unknown ${h.id}`)
}
