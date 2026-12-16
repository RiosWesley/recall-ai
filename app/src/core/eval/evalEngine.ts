// The engine the real-data eval runs with: embeddings only, cached by text hash.
// Generation is refused outright, so the eval can never spend on answers, summaries or facts.
import { createHash } from 'node:crypto'
import Database from 'better-sqlite3'
import type { AiEngine } from '../ai/engine.ts'

export interface EmbedStats {
  /** API calls made (each embeds up to BATCH texts) */
  calls: number
  /** texts sent to the API */
  texts: number
}

// the size the indexing job sends per call (handlers.ts)
const BATCH = 32

/** `inner` embeds with purpose 'avaliacao' so its spend shows apart in Ajustes › Gastos. */
export function evalEngine(inner: AiEngine, cachePath: string): { engine: AiEngine; stats: EmbedStats; close(): void } {
  const cache = new Database(cachePath)
  cache.exec('CREATE TABLE IF NOT EXISTS query_vectors (key TEXT PRIMARY KEY, vector BLOB NOT NULL)')
  const get = cache.prepare('SELECT vector FROM query_vectors WHERE key = ?').pluck()
  const put = cache.prepare('INSERT OR REPLACE INTO query_vectors (key, vector) VALUES (?, ?)')
  const { embed: model, embedDims: dims } = inner.models
  const keyOf = (text: string, kind: string) => createHash('sha1').update(`${model}\0${dims}\0${kind}\0${text}`).digest('hex')
  const read = (text: string, kind: string) => {
    const b = get.get(keyOf(text, kind)) as Buffer | undefined
    return b && new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
  }
  const stats: EmbedStats = { calls: 0, texts: 0 }
  const refuse = (): never => {
    throw new Error('the eval makes no generation calls')
  }

  const engine: AiEngine = {
    models: inner.models,
    async embed(texts, kind) {
      const missing = [...new Set(texts.filter((t) => !read(t, kind)))]
      for (let i = 0; i < missing.length; i += BATCH) {
        const batch = missing.slice(i, i + BATCH)
        stats.calls++
        stats.texts += batch.length
        const vectors = await inner.embed(batch, kind, 'avaliacao')
        batch.forEach((t, j) => put.run(keyOf(t, kind), Buffer.from(vectors[j].buffer, vectors[j].byteOffset, vectors[j].byteLength)))
      }
      return texts.map((t) => read(t, kind)!)
    },
    generateStructured: refuse,
    answerStream: refuse,
  }
  return { engine, stats, close: () => cache.close() }
}
