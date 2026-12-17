// What was noted (facts and events) ranked against a question, by meaning and by shared words.
// Notes say in one line what a chat says in fifty, so they find answers that message search misses.
import type { Db } from '../db/open.ts'
import type { AiEngine } from '../ai/engine.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { norm, wordMatches } from '../text.ts'
import { rrf } from './fuse.ts'
import type { Filters } from './query.ts'
import { queryVector, toVector } from './vector.ts'

export interface Note {
  kind: 'fact' | 'event'
  id: number
  chatId: number
  /** 'YYYY-MM-DD': when a fact was said, or the day of an event */
  date: string
  /** who a fact is about; empty for events */
  about: string
  text: string
  messageIds: number[]
}

interface Row extends Omit<Note, 'messageIds'> {
  ids: string
  vector: Buffer | null
}

/** `vectors` picks the meaning vectors of one model: vectors of another model (another engine mode) are never compared. */
function notes(db: Db, f: Filters, vectors: { model: string; dims: number } | null): Row[] {
  const v = INDEX_VERSION.extract
  const rows = db
    .prepare(
      `SELECT 'fact' kind, f.id, f.chat_id chatId, coalesce(f.at, '') date, coalesce(p.display_name, f.subject, '') about, f.text, f.source_message_ids ids, x.vector
         FROM facts f LEFT JOIN participants p ON p.id = f.participant_id LEFT JOIN memory_vectors x ON x.kind = 'fact' AND x.item_id = f.id AND x.model = @model AND x.dims = @dims
         LEFT JOIN fact_links l ON l.fact_id = f.id AND l.kind IN ('repeat', 'doubt')
         WHERE f.version = @v AND l.fact_id IS NULL
       UNION ALL
       SELECT 'event', e.id, e.chat_id, e.date, '', e.title || '. ' || e.summary, e.source_message_ids, x.vector
         FROM events e LEFT JOIN memory_vectors x ON x.kind = 'event' AND x.item_id = e.id AND x.model = @model AND x.dims = @dims WHERE e.version = @v`,
    )
    .all({ v, model: vectors?.model ?? '', dims: vectors?.dims ?? 0 }) as Row[]
  return rows.filter((r) => (f.chatId === undefined || r.chatId === f.chatId) && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to))
}

/** The notes closest to the question, best first. Without an engine or vectors, words alone rank them. */
export async function memorySearch(db: Db, engine: AiEngine | null, query: string, terms: string[], f: Filters, limit = 14): Promise<Note[]> {
  const rows = notes(db, f, engine ? { model: engine.models.embed, dims: engine.models.embedDims } : null)
  if (!rows.length) return []
  const key = (r: Row) => `${r.kind}:${r.id}`
  const byWords = rows
    .map((r) => {
      const words = norm(`${r.about} ${r.text}`).match(/[\p{L}\p{N}]+/gu) ?? []
      return { r, n: terms.filter((t) => words.some((w) => wordMatches(w, t))).length }
    })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || b.r.date.localeCompare(a.r.date))
    .map((x) => key(x.r))
  let byMeaning: string[] = []
  if (engine && rows.some((r) => r.vector)) {
    try {
      const q = await queryVector(engine, query)
      const qn = Math.hypot(...q) || 1
      byMeaning = rows
        .filter((r) => r.vector)
        .map((r) => {
          const vec = toVector(r.vector!)
          let dot = 0
          for (let i = 0; i < q.length; i++) dot += q[i] * vec[i]
          return [key(r), dot / qn] as const
        })
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([k]) => k)
    } catch {
      // no network: the words still rank
    }
  }
  const byKey = new Map(rows.map((r) => [key(r), r]))
  return rrf([byMeaning, byWords.slice(0, 40)])
    .slice(0, limit)
    .map(({ item }) => {
      const { ids, vector: _vector, ...note } = byKey.get(item)!
      return { ...note, messageIds: JSON.parse(ids) as number[] }
    })
}
