// Hybrid search: FTS (words) and vectors (meaning) fused per chunk, no LLM involved.
import type { Db } from '../db/open.ts'
import type { AiEngine } from '../ai/engine.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { wordMatches, norm } from '../text.ts'
import { ftsSearch } from './fts.ts'
import { vectorSearch } from './vector.ts'
import { rrf, chunksOfMessages } from './fuse.ts'
import { mergeFilters, parseQuery, type Filters, type ParsedQuery } from './query.ts'

export type Via = 'palavras' | 'significado'
/** why meaning results are or are not part of this answer */
export type Semantic = 'ok' | 'sem-chave' | 'sem-indice' | 'erro'

export interface Passage {
  chatId: number
  /** consecutive messages: the hits with one message of context each side */
  messageIds: number[]
  hits: { messageId: number; via: Via }[]
  score: number
  /** time of the first hit */
  at: string
}

export interface SearchResponse {
  parsed: ParsedQuery
  passages: Passage[]
  hitCount: number
  byVia: Record<Via, number>
  /** word hits with no filter at all, to suggest loosening */
  unfiltered: number
  semantic: Semantic
}

interface ChunkRow {
  id: number
  chat_id: number
  message_ids: string
}

export interface Ranked {
  parsed: ParsedQuery
  filters: Filters
  ftsMessages: number[]
  vectorChunks: number[]
  fused: number[]
  chunks: Map<number, number[]>
  chatOf: Map<number, number>
  semantic: Semantic
}

/** pseudo-chunk for a message no window holds yet */
const solo = (messageId: number) => -messageId

/**
 * The three rankings the eval compares, and what search builds passages from.
 * `textDates: false` keeps the dates written in the query out of the filter (the chosen ones still apply).
 */
export async function rank(db: Db, engine: AiEngine | null, query: string, chosen: Filters, today: string, textDates = true): Promise<Ranked> {
  const parsed = parseQuery(query, today)
  const filters = mergeFilters(textDates ? parsed.filters : { sender: parsed.filters.sender }, chosen)
  const ftsMessages = ftsSearch(db, parsed.terms, filters)

  let vectorChunks: number[] = []
  let semantic: Semantic = engine ? 'ok' : 'sem-chave'
  if (engine) {
    try {
      vectorChunks = await vectorSearch(db, engine, query, filters)
      if (!vectorChunks.length) semantic = 'sem-indice'
    } catch {
      // no network or a bad key must not break search: words still answer
      semantic = 'erro'
    }
  }

  const chunks = new Map<number, number[]>()
  const chatOf = new Map<number, number>()
  const chunkOf = new Map<number, number>()
  const ids = [...new Set([...ftsMessages])]
  if (ids.length || vectorChunks.length) {
    const rows = db
      .prepare(
        `SELECT DISTINCT c.id, c.chat_id, c.message_ids FROM chunks c, json_each(c.message_ids) j
         WHERE c.version = ? AND (j.value IN (SELECT value FROM json_each(?)) OR c.id IN (SELECT value FROM json_each(?)))`,
      )
      .all(INDEX_VERSION.chunks, JSON.stringify(ids), JSON.stringify(vectorChunks)) as ChunkRow[]
    for (const r of rows) {
      const list = JSON.parse(r.message_ids) as number[]
      chunks.set(r.id, list)
      chatOf.set(r.id, r.chat_id)
      for (const m of list) chunkOf.set(m, r.id)
    }
  }
  for (const id of ftsMessages) {
    if (chunkOf.has(id)) continue
    chunkOf.set(id, solo(id))
    chunks.set(solo(id), [id])
  }

  const fused = rrf([chunksOfMessages(ftsMessages, chunkOf), vectorChunks]).map((x) => x.item)
  return { parsed, filters, ftsMessages, vectorChunks, fused, chunks, chatOf, semantic }
}

interface Msg {
  id: number
  chat_id: number
  at: string
  body: string
}

/** The message of a meaning-only chunk that best shows why it matched. */
function representative(msgs: Msg[], terms: string[]): Msg {
  let best = msgs[Math.floor(msgs.length / 2)]
  let bestScore = 0
  for (const m of msgs) {
    const words = norm(m.body).match(/[\p{L}\p{N}]+/gu) ?? []
    const s = terms.filter((t) => words.some((w) => wordMatches(w, t.slice(0, Math.max(4, t.length - 2))))).length
    if (s > bestScore) (best = m), (bestScore = s)
  }
  return best
}

export async function search(
  db: Db,
  engine: AiEngine | null,
  req: { query: string; filters: Filters; order: 'relevancia' | 'data'; today: string; limit?: number },
): Promise<SearchResponse> {
  const r = await rank(db, engine, req.query, req.filters, req.today)
  const ftsSet = new Set(r.ftsMessages)
  const top = r.fused.slice(0, req.limit ?? 60)
  const allIds = [...new Set(top.flatMap((c) => r.chunks.get(c) ?? []))]
  const msgs = new Map(
    (db.prepare('SELECT id, chat_id, at, body FROM messages WHERE id IN (SELECT value FROM json_each(?))').all(JSON.stringify(allIds)) as Msg[]).map((m) => [m.id, m]),
  )

  const passages: Passage[] = top.flatMap((chunkId, rankIdx) => {
    const list = (r.chunks.get(chunkId) ?? []).map((id) => msgs.get(id)!).filter(Boolean)
    if (!list.length) return []
    let hits = list.filter((m) => ftsSet.has(m.id)).map((m) => ({ messageId: m.id, via: 'palavras' as Via }))
    if (!hits.length) hits = [{ messageId: representative(list, r.parsed.terms).id, via: 'significado' }]
    const pos = hits.map((h) => list.findIndex((m) => m.id === h.messageId))
    const slice = list.slice(Math.max(0, Math.min(...pos) - 1), Math.max(...pos) + 2)
    return [{ chatId: list[0].chat_id, messageIds: slice.map((m) => m.id), hits, score: 1 / (rankIdx + 1), at: msgs.get(hits[0].messageId)!.at }]
  })
  if (req.order === 'data') passages.sort((a, b) => b.at.localeCompare(a.at))

  const hits = passages.flatMap((p) => p.hits)
  const hasFilter = Object.keys(req.filters).length || Object.keys(r.parsed.filters).length
  return {
    parsed: r.parsed,
    passages,
    hitCount: hits.length,
    byVia: { palavras: hits.filter((h) => h.via === 'palavras').length, significado: hits.filter((h) => h.via === 'significado').length },
    unfiltered: hasFilter ? ftsSearch(db, r.parsed.terms, {}, 1000).length : r.ftsMessages.length,
    semantic: r.semantic,
  }
}
