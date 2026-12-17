// Downloads the voice notes, photos and videos of the chosen conversations, after each sync pass.
// Only what WhatsApp still serves is fetched: an old file whose link expired is not asked again
// from the sender's phone (that request would be a message sent in the person's name), so it keeps
// only its line. Files go to the same store as an export's (src/core/media/store.ts).
import type { Db } from '../db/open.ts'
import { linkFile, MAX_BYTES, storeBytes } from '../media/store.ts'
import { typeOfExt } from '../media/attachments.ts'

const MAX_TRIES = 3
const PER_PASS = 200

/** Fetches the decrypted bytes for a payload (the connection's downloader). */
export type MediaFetcher = (payload: string) => Promise<Uint8Array>

/** Returns the chats that got new files, so their media job can run. */
export async function downloadPendingMedia(db: Db, fetchMedia: MediaFetcher, stop: () => boolean = () => false): Promise<number[]> {
  // an export with media imported meanwhile already brought these files
  db.prepare('DELETE FROM sync_media WHERE message_id IN (SELECT message_id FROM media_files WHERE sha256 IS NOT NULL)').run()
  const due = db
    .prepare(
      `SELECT s.message_id, s.payload, s.ext, s.size, s.tries, m.chat_id FROM sync_media s JOIN messages m ON m.id = s.message_id
       WHERE s.tries < ? ORDER BY m.at DESC LIMIT ?`,
    )
    .all(MAX_TRIES, PER_PASS) as { message_id: number; payload: string; ext: string; size: number; tries: number; chat_id: number }[]
  const done = db.prepare('DELETE FROM sync_media WHERE message_id = ?')
  const failed = db.prepare('UPDATE sync_media SET tries = tries + 1, error = ? WHERE message_id = ?')
  const chats = new Set<number>()
  for (const r of due) {
    if (stop()) break
    const type = typeOfExt(r.ext)
    if (!type) {
      done.run(r.message_id)
      continue
    }
    if (r.size > MAX_BYTES[type]) {
      linkFile(db, { message_id: r.message_id, sha256: null, ext: r.ext, size: r.size, source: 'whatsapp', skipped: 'grande' })
      done.run(r.message_id)
      continue
    }
    try {
      const bytes = await fetchMedia(r.payload)
      if (bytes.byteLength > MAX_BYTES[type]) {
        linkFile(db, { message_id: r.message_id, sha256: null, ext: r.ext, size: bytes.byteLength, source: 'whatsapp', skipped: 'grande' })
      } else {
        const { sha256, size } = storeBytes(bytes, r.ext)
        linkFile(db, { message_id: r.message_id, sha256, ext: r.ext, size, source: 'whatsapp' })
        chats.add(r.chat_id)
      }
      done.run(r.message_id)
    } catch (err) {
      failed.run((err instanceof Error ? err.message : String(err)).slice(0, 300), r.message_id)
    }
  }
  return [...chats]
}
