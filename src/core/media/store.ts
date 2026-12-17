// Where media files live: <user data>/midia/<first two hex>/<sha256>.<ext>. A file is stored once
// whatever number of messages (or chats) carried it, and never inside the app or the repository.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Db } from '../db/open.ts'
import type { ReadableMedia } from './attachments.ts'

let root: string | null = null

/** Set once at start (the app's user data folder + 'midia'); tests and eval pass their own folder. */
export function setMediaRoot(dir: string) {
  root = dir
}

export function mediaRoot(): string {
  if (!root) throw new Error('media folder not configured (setMediaRoot)')
  return root
}

export const mediaPath = (sha256: string, ext: string) => join(mediaRoot(), sha256.slice(0, 2), `${sha256}.${ext}`)

const MB = 1024 * 1024
/**
 * Files over these sizes are not kept: a 40 MB voice note is hours long, and videos above the cap
 * are films, screen recordings or forwarded clips that would cost more to read than they tell.
 */
export const MAX_BYTES: Record<ReadableMedia, number> = { image: 20 * MB, audio: 40 * MB, video: 100 * MB }

export const sha256Of = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

/** Writes the bytes under their hash (no-op when that content is already stored). */
export function storeBytes(data: Uint8Array, ext: string): { sha256: string; size: number } {
  const sha256 = sha256Of(data)
  const path = mediaPath(sha256, ext)
  if (!existsSync(path) || statSync(path).size !== data.byteLength) {
    mkdirSync(dirname(path), { recursive: true })
    const part = `${path}.part`
    writeFileSync(part, data)
    renameSync(part, path)
  }
  return { sha256, size: data.byteLength }
}

export interface MediaFileRow {
  message_id: number
  sha256: string | null
  ext: string
  size: number
  source: 'export' | 'whatsapp'
  skipped: string | null
}

/** Records the file of a message. A message that already has a stored file keeps it. */
export function linkFile(db: Db, row: Omit<MediaFileRow, 'skipped'> & { skipped?: string | null }) {
  db.prepare(
    `INSERT INTO media_files (message_id, sha256, ext, size, source, skipped) VALUES (@message_id, @sha256, @ext, @size, @source, @skipped)
     ON CONFLICT (message_id) DO UPDATE SET sha256 = excluded.sha256, ext = excluded.ext, size = excluded.size, source = excluded.source, skipped = excluded.skipped
     WHERE media_files.sha256 IS NULL`,
  ).run({ skipped: null, ...row })
}
