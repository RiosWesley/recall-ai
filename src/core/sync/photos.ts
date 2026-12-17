// Profile photos of the chosen conversations and the people in them, saved to the user data folder
// so the orbs can show them. Each photo is checked at most once a week; a person without a photo,
// or who hides it, is remembered as such until the next check.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from '../db/open.ts'
import { sha1 } from '../import/identity.ts'
import { SELF_KEY } from './participants.ts'

const WEEK = 7 * 24 * 3600
const PER_PASS = 60

export interface PhotoSource {
  /** the photo's address, or undefined when there is none or it is hidden */
  urlOf(jid: string): Promise<string | undefined>
  download(url: string): Promise<Uint8Array>
}

/** The file a jid's photo is saved to; the name says nothing about who it is. */
export const photoFile = (jid: string) => `${sha1(`recall-photo:${jid}`).slice(0, 24)}.jpg`

/** Which jids want a photo now: chosen conversations, then the people who wrote in them. */
export function photosDue(db: Db, nowSec: number): string[] {
  const stale = nowSec - WEEK
  return db
    .prepare(
      `SELECT jid FROM (
         SELECT s.jid, 0 AS rank FROM sync_chats s WHERE s.selected = 1
         UNION
         SELECT p.jid, 1 AS rank FROM sync_participants p JOIN sync_chats s ON s.chat_id = p.chat_id AND s.selected = 1 WHERE p.jid != ?
       ) AS due
       WHERE NOT EXISTS (SELECT 1 FROM sync_contacts c WHERE c.jid = due.jid AND c.photo_checked_at > ?)
       GROUP BY jid ORDER BY min(rank), jid LIMIT ?`,
    )
    .pluck()
    .all(SELF_KEY, stale, PER_PASS) as string[]
}

/** Downloads what is due. Returns how many photos changed; stops early when `stop()` says so. */
export async function refreshPhotos(db: Db, dir: string, source: PhotoSource, nowSec: number, stop: () => boolean = () => false): Promise<number> {
  mkdirSync(dir, { recursive: true })
  const mark = db.prepare(
    `INSERT INTO sync_contacts (jid, photo_path, photo_checked_at) VALUES (@jid, @path, @at)
     ON CONFLICT (jid) DO UPDATE SET photo_path = excluded.photo_path, photo_checked_at = excluded.photo_checked_at`,
  )
  const chat = db.prepare('UPDATE sync_chats SET photo_path = ? WHERE jid = ?')
  let changed = 0
  for (const jid of photosDue(db, nowSec)) {
    if (stop()) break
    const file = photoFile(jid)
    let path: string | null = null
    try {
      const url = await source.urlOf(jid)
      if (url) {
        writeFileSync(join(dir, file), await source.download(url))
        path = file
      } else {
        rmSync(join(dir, file), { force: true })
      }
    } catch {
      // not found or not allowed: treated as no photo until the next check
      rmSync(join(dir, file), { force: true })
    }
    mark.run({ jid, path, at: nowSec })
    chat.run(path, jid)
    changed++
  }
  return changed
}
