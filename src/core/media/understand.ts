// The 'media' job of a chat: every stored audio, image and video file without a reading at the current
// version is transcribed or described, a few at a time, and the text is kept next to its message.
// A file that fails for its own sake (unreadable, refused) is tried at most MAX_ATTEMPTS times; a
// missing key, a quota or the network fail the job, which is retried like any other. A file that needs
// a tool not installed yet (ffmpeg, locally) is skipped without counting as a try: the rest of the chat
// is read, and the job then waits for the tool.
import type { Db } from '../db/open.ts'
import { EngineError, MissingToolError } from '../ai/engine.ts'
import type { JobContext } from '../jobs/runner.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { pool } from '../indexing/pool.ts'
import { mimeOfExt, typeOfExt } from './attachments.ts'
import { mediaPath } from './store.ts'

const MAX_ATTEMPTS = 3
/** Calls in flight: a voice note is small, and Flex answers slowly. */
const PARALLEL = 4

interface Pending {
  message_id: number
  sha256: string
  ext: string
  attempts: number
}

/** Files of the chat still to read at this version. */
export function pendingIn(db: Db, chatId: number): Pending[] {
  const rows = db
    .prepare(
      `SELECT f.message_id, f.sha256, f.ext, coalesce(t.attempts, 0) AS attempts
       FROM media_files f JOIN messages m ON m.id = f.message_id LEFT JOIN media_texts t ON t.message_id = f.message_id
       WHERE m.chat_id = ? AND f.sha256 IS NOT NULL
         AND (t.message_id IS NULL OR t.version != @v OR t.sha256 != f.sha256 OR (t.text IS NULL AND t.attempts < @max))
       ORDER BY m.at, m.ord`,
    )
    .all(chatId, { v: INDEX_VERSION.media, max: MAX_ATTEMPTS }) as Pending[]
  return rows.filter((r) => typeOfExt(r.ext) !== null)
}

/** Ready readings of files already read elsewhere (the same photo forwarded to two chats is read once). */
const readingOf = (db: Db, sha256: string) =>
  db.prepare('SELECT kind, model, text FROM media_texts WHERE sha256 = ? AND version = ? AND text IS NOT NULL LIMIT 1').get(sha256, INDEX_VERSION.media) as
    | { kind: string; model: string; text: string }
    | undefined

/** A failure that is the engine's, not the file's: the whole job waits or retries. */
const engineWide = (err: unknown) => err instanceof EngineError && ['auth', 'quota', 'network'].includes(err.code)

export interface MediaPass {
  /** some message got new text */
  wrote: boolean
  /** files were skipped until this tool is installed */
  waiting: MissingToolError | null
}

/** Reads what is pending in the chat. */
export async function readMedia(chatId: number, { db, engine, progress, shouldStop }: JobContext): Promise<MediaPass> {
  const items = pendingIn(db, chatId)
  if (!items.length) return { wrote: false, waiting: null }
  if (!engine) throw new EngineError('Configure a chave do Gemini em Ajustes.', 'auth')
  const reader = engine.readMedia?.bind(engine)
  if (!reader) return { wrote: false, waiting: null }

  const save = db.prepare(
    `INSERT INTO media_texts (message_id, sha256, kind, version, model, text, error, attempts) VALUES (@id, @sha, @kind, @v, @model, @text, @error, @attempts)
     ON CONFLICT (message_id) DO UPDATE SET sha256 = excluded.sha256, kind = excluded.kind, version = excluded.version, model = excluded.model,
       text = excluded.text, error = excluded.error, attempts = excluded.attempts, created_at = strftime('%Y-%m-%dT%H:%M:%S', 'now')`,
  )
  // the message's text changed: the word index takes it again on its next pass
  const unindex = db.prepare('DELETE FROM messages_fts WHERE rowid = ?')
  let done = 0
  let wrote = false
  let waiting: MissingToolError | null = null
  progress(0, items.length)

  await pool(items, engine.parallel?.('extracao') ?? PARALLEL, shouldStop, async (f) => {
    const type = typeOfExt(f.ext)!
    const kind = type === 'audio' ? 'transcricao' : 'descricao'
    const row = { id: f.message_id, sha: f.sha256, kind, v: INDEX_VERSION.media }
    try {
      const r = readingOf(db, f.sha256) ?? (await reader({ kind: type, path: mediaPath(f.sha256, f.ext), mime: mimeOfExt(f.ext) }))
      db.transaction(() => {
        save.run({ ...row, model: r.model, text: r.text, error: null, attempts: f.attempts })
        unindex.run(f.message_id)
      })()
      wrote = true
    } catch (err) {
      if (err instanceof MissingToolError) waiting = err
      else if (engineWide(err)) throw err
      else
        save.run({ ...row, model: '', text: null, error: (err instanceof Error ? err.message : String(err)).slice(0, 300), attempts: f.attempts + 1 })
    }
    progress(++done, items.length)
  })
  return { wrote, waiting }
}

/** Files given up after MAX_ATTEMPTS get their tries back ("Reprocessar"). */
export function forgetFailedReadings(db: Db, chatId: number) {
  db.prepare('DELETE FROM media_texts WHERE text IS NULL AND message_id IN (SELECT id FROM messages WHERE chat_id = ?)').run(chatId)
}
