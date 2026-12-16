// The four background jobs. Each finds what is still missing for its index version
// and writes it batch by batch; running one twice changes nothing.
import type { Db } from '../db/open.ts'
import type { Handler, JobContext } from '../jobs/runner.ts'
import { EngineError, type AiEngine } from '../ai/engine.ts'
import { sha1 } from '../import/identity.ts'
import { INDEX_VERSION } from './versions.ts'
import { chatMessages, chatName, promptLine, type MessageRow } from './messages.ts'
import { chunkMessages } from './chunks.ts'
import { summarySchema, extractSchema, validateSummary, validateExtraction } from './enrichment.ts'

const BATCH = 1000
const EMBED_BATCH = 32

/** Full-text index and chunking: no engine needed, so search works right after import. */
async function index(chatId: number, { db, progress, shouldStop }: JobContext) {
  const total = db.prepare("SELECT count(*) FROM messages WHERE chat_id = ? AND kind = 'text'").pluck().get(chatId) as number
  const pending = "FROM messages m WHERE chat_id = ? AND kind = 'text' AND NOT EXISTS (SELECT 1 FROM messages_fts f WHERE f.rowid = m.id)"
  const missing = db.prepare(`SELECT id, body ${pending} LIMIT ?`)
  const left = db.prepare(`SELECT count(*) ${pending}`).pluck()
  const insert = db.prepare('INSERT INTO messages_fts (rowid, body) VALUES (?, ?)')
  for (;;) {
    if (shouldStop()) return
    const rows = missing.all(chatId, BATCH) as { id: number; body: string }[]
    if (!rows.length) break
    db.transaction(() => rows.forEach((r) => insert.run(r.id, r.body)))()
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
}

const need = (engine: AiEngine | null) => {
  if (!engine) throw new EngineError('Configure a chave do Gemini em Ajustes.', 'auth')
  return engine
}

/** Months of a chat with enough text to be worth a summary, and the messages in each. */
function periods(db: Db, chatId: number, min = 5): [string, MessageRow[]][] {
  const byMonth = Map.groupBy(chatMessages(db, chatId, "AND m.kind = 'text'"), (m) => m.at.slice(0, 7))
  // ponytail: a month is capped at 400 messages per call; split busy months into weeks if the cap shows in the eval
  return [...byMonth].filter(([, rows]) => rows.length >= min).map(([p, rows]) => [p, rows.slice(0, 400)])
}

async function summarize(chatId: number, { db, engine, progress, shouldStop }: JobContext) {
  const e = need(engine)
  const v = INDEX_VERSION.summaries
  const name = chatName(db, chatId)
  const list = periods(db, chatId)
  const existing = db.prepare('SELECT input_sha1 FROM summaries WHERE chat_id = ? AND period = ? AND version = ?').pluck()
  const save = db.prepare(
    `INSERT INTO summaries (chat_id, period, version, model, input_sha1, text, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (chat_id, period, version) DO UPDATE SET model = excluded.model, input_sha1 = excluded.input_sha1,
       text = excluded.text, source_message_ids = excluded.source_message_ids, created_at = strftime('%Y-%m-%dT%H:%M:%S', 'now')`,
  )
  let done = 0
  for (const [period, rows] of list) {
    if (shouldStop()) return
    const input = sha1(rows.map((r) => r.id).join(','))
    if (existing.get(chatId, period, v) !== input) {
      const out = await e.generateStructured({
        system:
          'Você resume conversas de WhatsApp em português do Brasil. Use só o que está nas mensagens. ' +
          'Escreva de 2 a 4 frases sobre o que aconteceu no período. Liste em message_ids os ids (o número depois de "m") das mensagens que sustentam o resumo.',
        prompt: `Conversa "${name}", ${period}:\n${rows.map(promptLine).join('\n')}`,
        schema: summarySchema,
        purpose: 'resumo',
      })
      const s = validateSummary(out, new Set(rows.map((r) => r.id)))
      save.run(chatId, period, v, e.models.enrich, input, s.summary, JSON.stringify(s.messageIds))
    }
    progress(++done, list.length)
  }
}

async function extract(chatId: number, { db, engine, progress, shouldStop }: JobContext) {
  const e = need(engine)
  const v = INDEX_VERSION.extract
  const name = chatName(db, chatId)
  const list = periods(db, chatId, 3)
  const participants = new Map(
    (db.prepare('SELECT display_name, id FROM participants WHERE chat_id = ?').all(chatId) as { display_name: string; id: number }[]).map((p) => [
      p.display_name,
      p.id,
    ]),
  )
  const ran = db.prepare('SELECT input_sha1 FROM extraction_runs WHERE chat_id = ? AND period = ? AND version = ?').pluck()
  let done = 0
  for (const [period, rows] of list) {
    if (shouldStop()) return
    const input = sha1(rows.map((r) => r.id).join(','))
    if (ran.get(chatId, period, v) !== input) {
      const out = await e.generateStructured({
        system:
          'Você extrai de conversas de WhatsApp, em português do Brasil: fatos duradouros sobre as pessoas (saúde, trabalho, preferências, relações, endereços) ' +
          'e acontecimentos com data (viagens, mudanças, nascimentos, formaturas, cirurgias). Use só o que está escrito. ' +
          'Para cada item, informe em message_ids os ids (número depois de "m") das mensagens de onde ele veio. Se não houver nada, devolva listas vazias.',
        prompt: `Conversa "${name}", ${period}. Participantes: ${[...participants.keys()].join(', ')}.\n${rows.map(promptLine).join('\n')}`,
        schema: extractSchema,
        purpose: 'extracao',
      })
      const x = validateExtraction(out, new Set(rows.map((r) => r.id)), participants, period)
      db.transaction(() => {
        db.prepare('DELETE FROM facts WHERE chat_id = ? AND period = ? AND version = ?').run(chatId, period, v)
        db.prepare('DELETE FROM events WHERE chat_id = ? AND period = ? AND version = ?').run(chatId, period, v)
        const fact = db.prepare('INSERT INTO facts (chat_id, participant_id, period, version, model, text, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?)')
        for (const f of x.facts) fact.run(chatId, f.participantId, period, v, e.models.enrich, f.text, JSON.stringify(f.messageIds))
        const ev = db.prepare('INSERT INTO events (chat_id, period, version, model, date, title, summary, source_message_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        for (const x2 of x.events) ev.run(chatId, period, v, e.models.enrich, x2.date, x2.title, x2.summary, JSON.stringify(x2.messageIds))
        db.prepare('INSERT OR REPLACE INTO extraction_runs (chat_id, period, version, input_sha1) VALUES (?, ?, ?, ?)').run(chatId, period, v, input)
      })()
    }
    progress(++done, list.length)
  }
}

const byChat =
  (fn: (chatId: number, ctx: JobContext) => Promise<void>): Handler =>
  (job, ctx) =>
    fn(job.chat_id!, ctx)

export const handlers = { index: byChat(index), embed: byChat(embed), summarize: byChat(summarize), extract: byChat(extract) }

/** What an import queues, with the version each job builds. */
export const jobsForChat = [
  ['index', INDEX_VERSION.fts],
  ['embed', INDEX_VERSION.chunks],
  ['summarize', INDEX_VERSION.summaries],
  ['extract', INDEX_VERSION.extract],
] as const
