import type { Db } from '../db/open.ts'
import type { Filters } from './query.ts'
import { filterSql } from './filters.ts'

/** Terms are already normalised words, so quoting makes any user text safe for MATCH. */
export function ftsQuery(terms: string[], mode: 'or' | 'and' = 'or'): string {
  return terms.map((t) => `"${t.replaceAll('"', '')}"${t.length >= 4 ? '*' : ''}`).join(mode === 'or' ? ' OR ' : ' AND ')
}

/** Message ids ranked by BM25. */
export function ftsSearch(db: Db, terms: string[], f: Filters, limit = 200, mode: 'or' | 'and' = 'or'): number[] {
  if (!terms.length) return []
  const { where, params } = filterSql(db, f)
  return db
    .prepare(
      `SELECT m.id FROM messages_fts JOIN messages m ON m.id = messages_fts.rowid
       WHERE messages_fts MATCH ? ${where} ORDER BY bm25(messages_fts), m.at DESC LIMIT ?`,
    )
    .pluck()
    .all(ftsQuery(terms, mode), ...params, limit) as number[]
}
