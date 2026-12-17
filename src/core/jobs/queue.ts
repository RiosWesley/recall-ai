// Persistent job queue in SQLite. Every job is idempotent: handlers find the work
// still missing from the index and commit each batch in one transaction, so a crash
// or restart simply resumes where the last committed batch left off.
import type { Db } from '../db/open.ts'

export type JobKind = 'index' | 'media' | 'embed' | 'summarize' | 'extract' | 'profile'
export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'paused' | 'blocked'

export interface Job {
  id: number
  kind: JobKind
  dedupe_key: string
  chat_id: number | null
  status: JobStatus
  progress: number
  done_units: number
  total_units: number
  attempts: number
  error: string | null
  created_at: string
  updated_at: string
}

/**
 * Run order: search first, then reading the media (its text joins everything after), then meaning,
 * then enrichment; profiles last, once every chat's facts are in.
 */
export const KIND_ORDER: JobKind[] = ['index', 'media', 'embed', 'extract', 'summarize', 'profile']
export const NEEDS_ENGINE = new Set<JobKind>(['media', 'embed', 'summarize', 'extract', 'profile'])

const touch = "updated_at = strftime('%Y-%m-%dT%H:%M:%S', 'now')"

/**
 * Adds the job, or sends a finished/failed one back to the queue (new messages may
 * have arrived). A job the user paused stays paused. `chatId` null is a job over every chat.
 */
/** One job per kind, chat and version: the key that makes queueing it twice a no-op. */
export const jobKey = (kind: JobKind, chatId: number | null, version: number) => (chatId === null ? `${kind}:all:v${version}` : `${kind}:chat:${chatId}:v${version}`)

export function enqueue(db: Db, kind: JobKind, chatId: number | null, version: number) {
  db.prepare(
    `INSERT INTO jobs (kind, dedupe_key, chat_id, status) VALUES (?, ?, ?, 'queued')
     ON CONFLICT (dedupe_key) DO UPDATE SET status = 'queued', error = NULL, ${touch}
     WHERE status IN ('done', 'failed', 'blocked')`,
  ).run(kind, jobKey(kind, chatId, version), chatId)
}

/** After a crash or restart, work that was running goes back to the queue. */
export const recover = (db: Db) => db.prepare(`UPDATE jobs SET status = 'queued', ${touch} WHERE status = 'running'`).run().changes

export function claimNext(db: Db, engineReady: boolean): Job | null {
  return db.transaction(() => {
    const order = `CASE kind ${KIND_ORDER.map((k, i) => `WHEN '${k}' THEN ${i}`).join(' ')} END`
    const kinds = engineReady ? KIND_ORDER : KIND_ORDER.filter((k) => !NEEDS_ENGINE.has(k))
    const job = db
      .prepare(`SELECT * FROM jobs WHERE status = 'queued' AND kind IN (${kinds.map(() => '?').join(',')}) ORDER BY ${order}, id LIMIT 1`)
      .get(...kinds) as Job | undefined
    if (!job) return null
    db.prepare(`UPDATE jobs SET status = 'running', attempts = attempts + 1, error = NULL, ${touch} WHERE id = ?`).run(job.id)
    return { ...job, status: 'running' as const, attempts: job.attempts + 1 }
  })()
}

export const statusOf = (db: Db, id: number) => db.prepare('SELECT status FROM jobs WHERE id = ?').pluck().get(id) as JobStatus | undefined

export function setProgress(db: Db, id: number, done: number, total: number) {
  db.prepare(`UPDATE jobs SET done_units = ?, total_units = ?, progress = ?, ${touch} WHERE id = ?`).run(done, total, total ? done / total : 1, id)
}

/** Only a running job finishes; one the user paused meanwhile stays paused. */
export function finish(db: Db, id: number, status: 'done' | 'failed' | 'blocked', error: string | null = null) {
  db.prepare(`UPDATE jobs SET status = ?, error = ?, progress = CASE WHEN ? = 'done' THEN 1 ELSE progress END, ${touch} WHERE id = ? AND status = 'running'`).run(
    status,
    error,
    status,
    id,
  )
}

export const pause = (db: Db, id: number) =>
  db.prepare(`UPDATE jobs SET status = 'paused', ${touch} WHERE id = ? AND status IN ('queued', 'running', 'blocked')`).run(id)
export const resume = (db: Db, id: number) => db.prepare(`UPDATE jobs SET status = 'queued', ${touch} WHERE id = ? AND status = 'paused'`).run(id)
export const retry = (db: Db, id: number) =>
  db.prepare(`UPDATE jobs SET status = 'queued', error = NULL, ${touch} WHERE id = ? AND status IN ('failed', 'blocked')`).run(id)
/** A key was configured: jobs that waited for one go back to the queue. */
export const unblock = (db: Db) => db.prepare(`UPDATE jobs SET status = 'queued', error = NULL, ${touch} WHERE status = 'blocked'`).run()
/** Jobs that need the AI engine wait, visibly, until a key is set. */
export const blockEngineJobs = (db: Db, reason: string) =>
  db
    .prepare(`UPDATE jobs SET status = 'blocked', error = ?, ${touch} WHERE status = 'queued' AND kind IN (${[...NEEDS_ENGINE].map((k) => `'${k}'`).join(',')})`)
    .run(reason)

export const listJobs = (db: Db) => db.prepare('SELECT * FROM jobs ORDER BY id').all() as Job[]
