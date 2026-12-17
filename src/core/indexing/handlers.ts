// The background jobs of one chat. Each finds what is still missing for its index version
// and writes it batch by batch; running one twice changes nothing.
import type { Db } from '../db/open.ts'
import type { Handler, JobContext } from '../jobs/runner.ts'
import { enqueue, jobKey, type JobKind } from '../jobs/queue.ts'
import { profile } from '../people/profile.ts'
import { EngineError, type AiEngine } from '../ai/engine.ts'
import { isLocalModel } from '../ai/local/catalog.ts'
import { sha1 } from '../import/identity.ts'
import { INDEX_VERSION } from './versions.ts'
import { chatMessages, chatName, READABLE, type MessageRow } from './messages.ts'
import { DERIVED_COLUMNS, JOIN_DERIVED, readableBody } from '../media/content.ts'
import { forgetFailedReadings, readMedia } from '../media/understand.ts'
import { pool } from './pool.ts'

export { pool }
import { windows, windowText } from './windows.ts'
import { extractPrompt, extractSystem, mergeSummarySystem, summarySystem } from './prompts.ts'
import { chunkMessages } from './chunks.ts'
import { summarySchema, extractSchema, twins, validateSummary, validateExtraction } from './enrichment.ts'
import { carryPiece, carrySource, chatVoices, mergeFactTwins, tidyExtraction } from './carry.ts'

const BATCH = 1000
const EMBED_BATCH = 32

/** Full-text index and chunking: no engine needed, so search works right after import. */
async function index(chatId: number, { db, progress, shouldStop }: JobContext) {
  const total = db.prepare(`SELECT count(*) FROM messages m ${JOIN_DERIVED} WHERE m.chat_id = ? AND ${READABLE}`).pluck().get(chatId) as number
  const pending = `FROM messages m ${JOIN_DERIVED} WHERE m.chat_id = ? AND ${READABLE} AND NOT EXISTS (SELECT 1 FROM messages_fts f WHERE f.rowid = m.id)`
  const missing = db.prepare(`SELECT m.id, m.kind, m.body, ${DERIVED_COLUMNS} ${pending} LIMIT ?`)
  const left = db.prepare(`SELECT count(*) ${pending}`).pluck()
  const insert = db.prepare('INSERT INTO messages_fts (rowid, body) VALUES (?, ?)')
  for (;;) {
    if (shouldStop()) return
    const rows = missing.all(chatId, BATCH) as { id: number; kind: string; body: string; derived_text: string | null; derived_ext: string | null }[]
    if (!rows.length) break
    db.transaction(() => rows.forEach((r) => insert.run(r.id, readableBody(r))))()
    progress(total - (left.get(chatId) as number), total)
  }
  writeChunks(db, chatId)
  progress(total, total)
}

/** Recomputes a chat's windows; unchanged windows keep their rows (and embeddings). */
export function writeChunks(db: Db, chatId: number) {
  const v = INDEX_VERSION.chunks
  const drafts = chunkMessages(chatName(db, chatId), chatMessages(db, chatId))
  db.transaction(() => {
    const keep = new Set<number>()
    const upsert = db.prepare(
      `INSERT INTO chunks (chat_id, version, first_message_id, last_message_id, message_ids, text, text_sha1) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (version, chat_id, first_message_id) DO UPDATE SET last_message_id = excluded.last_message_id,
         message_ids = excluded.message_ids, text = excluded.text, text_sha1 = excluded.text_sha1
       RETURNING id`,
    )
    for (const d of drafts) {
      const id = upsert.pluck().get(chatId, v, d.messageIds[0], d.messageIds.at(-1), JSON.stringify(d.messageIds), d.text, sha1(d.text)) as number
      keep.add(id)
    }
    const stale = (db.prepare('SELECT id FROM chunks WHERE chat_id = ? AND version = ?').pluck().all(chatId, v) as number[]).filter((id) => !keep.has(id))
    for (const id of stale) {
      db.prepare('DELETE FROM embeddings WHERE chunk_id = ?').run(id)
      db.prepare('DELETE FROM chunks WHERE id = ?').run(id)
    }
  })()
}

async function embed(chatId: number, { db, engine, progress, shouldStop }: JobContext) {
  const e = need(engine)
  const { embed: model, embedDims: dims } = e.models
  writeChunks(db, chatId)
  const all = db.prepare('SELECT count(*) FROM chunks WHERE chat_id = ? AND version = ?').pluck().get(chatId, INDEX_VERSION.chunks) as number
  const pending = `FROM chunks c
     WHERE c.chat_id = ? AND c.version = ? AND NOT EXISTS
       (SELECT 1 FROM embeddings x WHERE x.chunk_id = c.id AND x.model = ? AND x.dims = ? AND x.text_sha1 = c.text_sha1)`
  const missing = db.prepare(`SELECT c.id, c.text, c.text_sha1 ${pending} ORDER BY c.id LIMIT ?`)
  const left = db.prepare(`SELECT count(*) ${pending}`).pluck()
  const save = db.prepare('INSERT OR REPLACE INTO embeddings (chunk_id, model, dims, text_sha1, vector) VALUES (?, ?, ?, ?, ?)')
  for (;;) {
    if (shouldStop()) return
    const rows = missing.all(chatId, INDEX_VERSION.chunks, model, dims, EMBED_BATCH) as { id: number; text: string; text_sha1: string }[]
    if (!rows.length) break
    const vectors = await e.embed(rows.map((r) => r.text), 'document', 'indexacao')
    db.transaction(() => rows.forEach((r, i) => save.run(r.id, model, dims, r.text_sha1, Buffer.from(vectors[i].buffer, vectors[i].byteOffset, vectors[i].byteLength))))()
    progress(all - (left.get(chatId, INDEX_VERSION.chunks, model, dims) as number), all)
  }
  // facts and events too, so a change of embedding model (engine mode) redoes every vector the questions compare
  await embedMemory(db, e, chatId, shouldStop)
}

/**
 * Queues the embed job of every chat with chunks the current engine's embedding model has not
 * embedded yet: after the engine mode changes, and on start. Vectors of another model stay
 * stored (switching back costs nothing) but are never compared with this model's.
 */
export function ensureEmbeddings(db: Db, engine: AiEngine) {
  const { embed: model, embedDims: dims } = engine.models
  const chats = db
    .prepare(
      `SELECT DISTINCT c.chat_id FROM chunks c WHERE c.version = ? AND NOT EXISTS
         (SELECT 1 FROM embeddings x WHERE x.chunk_id = c.id AND x.model = ? AND x.dims = ? AND x.text_sha1 = c.text_sha1)
       UNION
       SELECT f.chat_id FROM facts f WHERE f.version = ? AND NOT EXISTS (SELECT 1 FROM memory_vectors x WHERE x.kind = 'fact' AND x.item_id = f.id AND x.model = ? AND x.dims = ?)`,
    )
    .pluck()
    .all(INDEX_VERSION.chunks, model, dims, INDEX_VERSION.extract, model, dims) as number[]
  for (const chatId of chats) enqueue(db, 'embed', chatId, INDEX_VERSION.chunks)
  return chats.length
}

const need = (engine: AiEngine | null) => {
  if (!engine) throw new EngineError('Configure a chave do Gemini em Ajustes.', 'auth')
  return engine
}

const PARALLEL = 4

const textRows = (db: Db, chatId: number) => chatMessages(db, chatId, `AND ${READABLE}`)
/** What a stored result was made from: the messages and who the text is written to. A change in either redoes it. */
// a media message counts with its reading, so reading it again differently redoes the piece; typed text never changes
const inputOf = (rows: MessageRow[], reader: string | null) => sha1(`${reader ?? ''}|${rows.map((r) => (r.derived ? `${r.id}:${sha1(r.body).slice(0, 8)}` : r.id)).join(',')}`)

/** Drops what an older version or a since-changed split of the chat left behind. */
function prune(db: Db, table: 'summaries' | 'facts' | 'events' | 'extraction_runs', chatId: number, version: number, keep: string[]) {
  db.prepare(`DELETE FROM ${table} WHERE chat_id = ? AND (version != ? OR period NOT IN (SELECT value FROM json_each(?)))`).run(chatId, version, JSON.stringify(keep))
}

/** The name the person who exported the chat has in it, if they said who they are. */
const selfIn = (db: Db, chatId: number) =>
  (db.prepare('SELECT display_name FROM participant_person WHERE chat_id = ? AND is_self = 1').pluck().get(chatId) as string | undefined) ?? null

/**
 * One summary per month. A month too long for one call is summarised piece by piece
 * (stored under the piece's key) and the pieces are then merged into the month's summary.
 */
async function summarize(chatId: number, { db, engine, progress, shouldStop }: JobContext) {
  const e = need(engine)
  const v = INDEX_VERSION.summaries
  const name = chatName(db, chatId)
  const reader = selfIn(db, chatId)
  const system = summarySystem(reader, isLocalModel(e.models.enrich))
  const pieces = windows(textRows(db, chatId), 40_000, 5)
  const existing = db.prepare('SELECT input_sha1 FROM summaries WHERE chat_id = ? AND period = ? AND version = ?').pluck()
  const stored = db.prepare('SELECT text, source_message_ids FROM summaries WHERE chat_id = ? AND period = ? AND version = ?')
  const save = db.prepare(
    `INSERT INTO summaries (chat_id, period, version, model, input_sha1, text, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (chat_id, period, version) DO UPDATE SET model = excluded.model, input_sha1 = excluded.input_sha1,
       text = excluded.text, source_message_ids = excluded.source_message_ids, created_at = strftime('%Y-%m-%dT%H:%M:%S', 'now')`,
  )
  const months = [...Map.groupBy(pieces, (w) => w.key.slice(0, 7))]
  const merges = months.filter(([month, list]) => list.length > 1 || list[0].key !== month)
  const steps = pieces.length + merges.length
  let done = 0

  const width = e.parallel?.('resumo') ?? PARALLEL
  await pool(pieces, width, shouldStop, async (w) => {
    const input = inputOf(w.rows, reader)
    if (existing.get(chatId, w.key, v) !== input) {
      const out = await e.generateStructured({ system, prompt: `Conversa "${name}".\n\n${windowText(w.rows)}`, schema: summarySchema, purpose: 'resumo' })
      const s = validateSummary(out, new Set(w.rows.map((r) => r.id)))
      save.run(chatId, w.key, v, e.models.enrich, input, s.summary, JSON.stringify(s.messageIds))
    }
    progress(++done, steps)
  })
  if (shouldStop()) return

  await pool(merges, width, shouldStop, async ([month, list]) => {
    const parts = list.map((w) => stored.get(chatId, w.key, v) as { text: string; source_message_ids: string })
    const input = sha1(list.map((w) => inputOf(w.rows, reader)).join(','))
    if (existing.get(chatId, month, v) !== input) {
      const out = await e.generateStructured({
        system: mergeSummarySystem,
        prompt: `Conversa "${name}", ${month}.\n\n` + parts.map((p, i) => `Parte ${i + 1} (ids ${p.source_message_ids}): ${p.text}`).join('\n'),
        schema: summarySchema,
        purpose: 'resumo',
      })
      const s = validateSummary(out, new Set(parts.flatMap((p) => JSON.parse(p.source_message_ids) as number[])))
      save.run(chatId, month, v, e.models.enrich, input, s.summary, JSON.stringify(s.messageIds))
    }
    progress(++done, steps)
  })
  if (!shouldStop()) prune(db, 'summaries', chatId, v, [...pieces.map((w) => w.key), ...months.map(([m]) => m)])
}

async function extract(chatId: number, { db, engine, progress, shouldStop }: JobContext) {
  const e = need(engine)
  const v = INDEX_VERSION.extract
  const name = chatName(db, chatId)
  const pieces = windows(textRows(db, chatId))
  const people = db.prepare('SELECT display_name, participant_id AS id, is_self FROM participant_person WHERE chat_id = ?').all(chatId) as { display_name: string; id: number; is_self: number }[]
  const participants = new Map(people.map((p) => [p.display_name, p.id]))
  const reader = selfIn(db, chatId)
  const system = extractSystem(reader, isLocalModel(e.models.extract))
  const voices = chatVoices(db, chatId)
  const ran = db.prepare('SELECT input_sha1 FROM extraction_runs WHERE chat_id = ? AND period = ? AND version = ?').pluck()
  const fact = db.prepare(
    'INSERT INTO facts (chat_id, participant_id, subject, period, version, model, text, category, importance, at, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  const event = db.prepare('INSERT INTO events (chat_id, period, version, model, date, title, summary, people, importance, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  let done = 0

  await pool(pieces, e.parallel?.('extracao') ?? PARALLEL, shouldStop, async (w) => {
    const input = inputOf(w.rows, reader)
    const from = ran.get(chatId, w.key, v) !== input ? carrySource(db, chatId, w.key, input, v) : null
    if (from !== null) {
      // the same messages were read by an older prompt: its notes are rewritten in the standard instead
      await carryPiece(db, e, chatId, name, w.key, input, from, v, voices)
    } else if (ran.get(chatId, w.key, v) !== input) {
      const out = await e.generateStructured({ system, prompt: extractPrompt(name, [...participants.keys()], windowText(w.rows)), schema: extractSchema, purpose: 'extracao' })
      const dayOf = new Map(w.rows.map((r) => [r.id, r.at.slice(0, 10)]))
      const x = tidyExtraction(validateExtraction(out, new Set(dayOf.keys()), participants, { from: w.rows[0].at.slice(0, 10), to: w.rows.at(-1)!.at.slice(0, 10) }), voices)
      db.transaction(() => {
        db.prepare('DELETE FROM facts WHERE chat_id = ? AND period = ? AND version = ?').run(chatId, w.key, v)
        db.prepare('DELETE FROM events WHERE chat_id = ? AND period = ? AND version = ?').run(chatId, w.key, v)
        for (const f of x.facts) {
          // a fact is dated by when it was said: its earliest source message
          const at = f.messageIds.map((id) => dayOf.get(id)!).sort()[0]
          fact.run(chatId, f.participantId, f.subject, w.key, v, e.models.extract, f.text, f.category, f.importance, at, JSON.stringify(f.messageIds))
        }
        for (const ev of x.events) event.run(chatId, w.key, v, e.models.extract, ev.date, ev.title, ev.summary, JSON.stringify(ev.people), ev.importance, JSON.stringify(ev.messageIds))
      })()
      // the extraction prompt is the measured one (prompts.ts); the standard comes from the same pass
      // that carries older notes, which also records the piece as read
      await carryPiece(db, e, chatId, name, w.key, input, v, v, voices)
    }
    progress(++done, pieces.length)
  })
  if (shouldStop()) return
  const keep = pieces.map((w) => w.key)
  db.transaction(() => (['facts', 'events', 'extraction_runs'] as const).forEach((t) => prune(db, t, chatId, v, keep)))()
  mergeTwins(db, chatId, v)
  mergeFactTwins(db, chatId, v)
  await embedMemory(db, e, chatId, shouldStop)
}

/** Two pieces of the chat can note the same happening: one stays, with the messages of both. */
function mergeTwins(db: Db, chatId: number, v: number) {
  const rows = db.prepare('SELECT id, date, title, coalesce(importance, 2) importance, source_message_ids FROM events WHERE chat_id = ? AND version = ?').all(chatId, v) as {
    id: number
    date: string
    title: string
    importance: number
    source_message_ids: string
  }[]
  const found = twins(rows.map((r) => ({ ...r, messageIds: JSON.parse(r.source_message_ids) as number[] })))
  db.transaction(() => {
    for (const t of found) {
      db.prepare('UPDATE events SET source_message_ids = ? WHERE id = ?').run(JSON.stringify(t.messageIds), t.keep)
      db.prepare('DELETE FROM events WHERE id IN (SELECT value FROM json_each(?))').run(JSON.stringify(t.drop))
    }
  })()
}

/** Meaning vectors for the chat's facts and events that have none yet, so questions can find them. */
async function embedMemory(db: Db, e: AiEngine, chatId: number, shouldStop: () => boolean) {
  const { embed: model, embedDims: dims } = e.models
  db.exec("DELETE FROM memory_vectors WHERE (kind = 'fact' AND item_id NOT IN (SELECT id FROM facts)) OR (kind = 'event' AND item_id NOT IN (SELECT id FROM events))")
  const missing = db.prepare(
    `SELECT 'fact' kind, f.id, coalesce(p.display_name, f.subject, '') || ': ' || f.text text FROM facts f LEFT JOIN participants p ON p.id = f.participant_id
       WHERE f.chat_id = @chat AND f.version = @v AND NOT EXISTS (SELECT 1 FROM memory_vectors x WHERE x.kind = 'fact' AND x.item_id = f.id AND x.model = @model AND x.dims = @dims)
     UNION ALL
     SELECT 'event', ev.id, ev.date || ' ' || ev.title || '. ' || ev.summary FROM events ev
       WHERE ev.chat_id = @chat AND ev.version = @v AND NOT EXISTS (SELECT 1 FROM memory_vectors x WHERE x.kind = 'event' AND x.item_id = ev.id AND x.model = @model AND x.dims = @dims)
     LIMIT @n`,
  )
  const save = db.prepare('INSERT OR REPLACE INTO memory_vectors (kind, item_id, model, dims, vector) VALUES (?, ?, ?, ?, ?)')
  while (!shouldStop()) {
    const rows = missing.all({ chat: chatId, v: INDEX_VERSION.extract, model, dims, n: EMBED_BATCH }) as { kind: string; id: number; text: string }[]
    if (!rows.length) break
    const vectors = await e.embed(rows.map((r) => r.text), 'document', 'indexacao')
    db.transaction(() => rows.forEach((r, i) => save.run(r.kind, r.id, model, dims, Buffer.from(vectors[i].buffer, vectors[i].byteOffset, vectors[i].byteLength))))()
  }
}

const byChat =
  (fn: (chatId: number, ctx: JobContext) => Promise<void>): Handler =>
  (job, ctx) =>
    fn(job.chat_id!, ctx)

/**
 * Reads the chat's media; new text goes through every index after it (word index, chunks, enrichment).
 * Files skipped for a missing tool leave the job waiting for it, after the rest was read.
 */
async function media(chatId: number, ctx: JobContext) {
  const pass = await readMedia(chatId, ctx)
  if (pass.wrote) enqueueForChat(ctx.db, chatId)
  if (pass.waiting) throw pass.waiting
}

export const handlers: Record<JobKind, Handler> = { index: byChat(index), media: byChat(media), embed: byChat(embed), summarize: byChat(summarize), extract: byChat(extract), profile: (_job, ctx) => profile(ctx) }

/** What an import queues, with the version each job builds. */
export const jobsForChat = [
  ['index', INDEX_VERSION.fts],
  ['media', INDEX_VERSION.media],
  ['embed', INDEX_VERSION.chunks],
  ['summarize', INDEX_VERSION.summaries],
  ['extract', INDEX_VERSION.extract],
] as const

/** Queues everything a chat needs after an import, and the pass over people that follows from it. */
export function enqueueForChat(db: Db, chatId: number) {
  for (const [kind, v] of jobsForChat) enqueue(db, kind, chatId, v)
  enqueue(db, 'profile', null, INDEX_VERSION.profile)
}

/**
 * On start: jobs of versions the app no longer builds are dropped, and every chat gets the jobs
 * it lacks at the current versions. This is how data made by an older app is rebuilt after an update.
 */
export function syncJobs(db: Db) {
  const chats = db.prepare('SELECT id FROM chats').pluck().all() as number[]
  const wanted: { kind: JobKind; chatId: number | null; v: number }[] = chats.flatMap((c) => jobsForChat.map(([kind, v]) => ({ kind, chatId: c, v })))
  if (chats.length) wanted.push({ kind: 'profile', chatId: null, v: INDEX_VERSION.profile })
  db.prepare('DELETE FROM jobs WHERE dedupe_key NOT IN (SELECT value FROM json_each(?))').run(JSON.stringify(wanted.map((w) => jobKey(w.kind, w.chatId, w.v))))
  const have = new Set(db.prepare('SELECT dedupe_key FROM jobs').pluck().all() as string[])
  for (const w of wanted) if (!have.has(jobKey(w.kind, w.chatId, w.v))) enqueue(db, w.kind, w.chatId, w.v)
}

/**
 * Forgets what was read from a chat so its summaries, facts and events are written again from the
 * messages, and media files given up after failing get read again.
 */
export function reprocess(db: Db, chatId: number) {
  db.transaction(() => {
    forgetFailedReadings(db, chatId)
    db.prepare('DELETE FROM extraction_runs WHERE chat_id = ?').run(chatId)
    db.prepare("UPDATE summaries SET input_sha1 = '' WHERE chat_id = ?").run(chatId)
    db.prepare("UPDATE profiles SET input_sha1 = ''").run()
  })()
  enqueue(db, 'media', chatId, INDEX_VERSION.media)
  enqueue(db, 'summarize', chatId, INDEX_VERSION.summaries)
  enqueue(db, 'extract', chatId, INDEX_VERSION.extract)
  enqueue(db, 'profile', null, INDEX_VERSION.profile)
}
