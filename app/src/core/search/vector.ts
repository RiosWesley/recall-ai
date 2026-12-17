// Brute-force cosine over every stored chunk vector, kept in memory.
// ponytail: linear scan; fine to ~200k chunks. Move to sqlite-vec or an ANN index beyond that.
import type { Db } from '../db/open.ts'
import type { AiEngine } from '../ai/engine.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import type { Filters } from './query.ts'
import { filterSql } from './filters.ts'

interface Entry {
  chunkId: number
  vec: Float32Array
}

const cache = new WeakMap<Db, { key: string; entries: Entry[] }>()

function entries(db: Db, model: string, dims: number): Entry[] {
  const key = JSON.stringify(db.prepare('SELECT count(*) n, max(rowid) r FROM embeddings WHERE model = ? AND dims = ?').get(model, dims)) + model + dims
  const hit = cache.get(db)
  if (hit?.key === key) return hit.entries
  const rows = db
    .prepare(
      `SELECT e.chunk_id, e.vector FROM embeddings e JOIN chunks c ON c.id = e.chunk_id
       WHERE e.model = ? AND e.dims = ? AND c.version = ? AND e.text_sha1 = c.text_sha1`,
    )
    .all(model, dims, INDEX_VERSION.chunks) as { chunk_id: number; vector: Buffer }[]
  const list = rows.map((r) => ({ chunkId: r.chunk_id, vec: toVector(r.vector) }))
  cache.set(db, { key, entries: list })
  return list
}

export const hasVectors = (db: Db, engine: AiEngine) => entries(db, engine.models.embed, engine.models.embedDims).length > 0

/** Chunks that contain at least one message passing the filters. */
function allowedChunks(db: Db, f: Filters): Set<number> | null {
  const { where, params } = filterSql(db, f)
  if (!where) return null
  return new Set(
    db
      .prepare(`SELECT DISTINCT c.id FROM chunks c, json_each(c.message_ids) j JOIN messages m ON m.id = j.value WHERE c.version = ? ${where}`)
      .pluck()
      .all(INDEX_VERSION.chunks, ...params) as number[],
  )
}

// one question is embedded once, however many indexes it is compared against
let lastQuery: { engine: AiEngine; query: string; vector: Promise<Float32Array> } | null = null
export function queryVector(engine: AiEngine, query: string): Promise<Float32Array> {
  if (lastQuery?.engine !== engine || lastQuery.query !== query) {
    const vector = engine.embed([query], 'query', 'busca').then(([v]) => v)
    lastQuery = { engine, query, vector }
    // a failed call must not be handed to the next asker
    vector.catch(() => (lastQuery = null))
  }
  return lastQuery.vector
}

export const toVector = (b: Buffer) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))

/** Chunk ids ranked by similarity to the query. */
export async function vectorSearch(db: Db, engine: AiEngine, query: string, f: Filters, limit = 50): Promise<number[]> {
  const list = entries(db, engine.models.embed, engine.models.embedDims)
  if (!list.length || !query.trim()) return []
  const q = await queryVector(engine, query)
  const qn = Math.hypot(...q) || 1
  const allowed = allowedChunks(db, f)
  const scored: [number, number][] = []
  for (const e of list) {
    if (allowed && !allowed.has(e.chunkId)) continue
    let dot = 0
    for (let i = 0; i < q.length; i++) dot += q[i] * e.vec[i]
    scored.push([e.chunkId, dot / qn])
  }
  return scored.sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id)
}
