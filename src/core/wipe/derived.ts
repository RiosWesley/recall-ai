// "Apagar só o que a IA gerou" (Ajustes > Dados): forgets everything a model wrote from the messages
// and queues it to be done again by the engine in use. Messages, people, names, answers given in
// "Quem é quem", saved questions and spend history stay. The job runner must be stopped while it runs.
import type { Db } from '../db/open.ts'
import { syncJobs } from '../indexing/handlers.ts'
import { NEEDS_ENGINE } from '../jobs/queue.ts'

/** Tables whose rows a model produced and the queue rebuilds; the order respects references. */
export const AI_TABLES = ['fact_links', 'memory_vectors', 'profiles', 'facts', 'events', 'summaries', 'extraction_runs', 'embeddings', 'media_texts'] as const

export type DerivedCounts = Record<'facts' | 'events' | 'summaries' | 'profiles' | 'embeddings' | 'mediaTexts', number>

const count = (db: Db, table: string) => db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get() as number

/** What "apagar só o que a IA gerou" would remove now. */
export function derivedCounts(db: Db): DerivedCounts {
  return {
    facts: count(db, 'facts'),
    events: count(db, 'events'),
    summaries: count(db, 'summaries'),
    profiles: count(db, 'profiles'),
    embeddings: count(db, 'embeddings') + count(db, 'memory_vectors'),
    mediaTexts: count(db, 'media_texts'),
  }
}

/** Deletes what the AI generated and queues it again; returns what was removed. */
export function wipeDerived(db: Db): DerivedCounts {
  const before = derivedCounts(db)
  // the word index of a media message holds what was read from it: those rows are indexed again
  const kinds = [...NEEDS_ENGINE, 'index']
  db.transaction(() => {
    db.prepare('DELETE FROM messages_fts WHERE rowid IN (SELECT message_id FROM media_texts WHERE text IS NOT NULL)').run()
    for (const t of AI_TABLES) db.prepare(`DELETE FROM ${t}`).run()
    // their done (or failed) jobs would say there is nothing left to do; syncJobs queues them again.
    // index jobs only add the missing word rows and chunks, so redoing them costs nothing
    db.prepare(`DELETE FROM jobs WHERE kind IN (SELECT value FROM json_each(?))`).run(JSON.stringify(kinds))
  })()
  syncJobs(db)
  return before
}
