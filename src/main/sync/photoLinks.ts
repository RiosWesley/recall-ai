// Profile photos the WhatsApp connection saved, as addresses the renderer can load. Files live in
// the user data folder and are served by the recall-photo:// scheme (photoScheme.ts); a chat or a
// participant without a photo gets null.
import type { Db } from '../../core/db/open.ts'

export const PHOTO_SCHEME = 'recall-photo'

export const photoUrl = (file: string | null | undefined) => (file ? `${PHOTO_SCHEME}://foto/${file}` : null)

const hasSyncTables = (db: Db) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sync_chats'").get()

export interface PhotoLinks {
  chat(chatId: number): string | null
  participant(participantId: number): string | null
}

/** One read of every saved photo, for building a list. */
export function photoLinks(db: Db): PhotoLinks {
  if (!hasSyncTables(db)) return { chat: () => null, participant: () => null }
  const chats = new Map(
    (db.prepare('SELECT chat_id, photo_path FROM sync_chats WHERE chat_id IS NOT NULL AND photo_path IS NOT NULL').all() as { chat_id: number; photo_path: string }[]).map((r) => [r.chat_id, r.photo_path]),
  )
  const participants = new Map(
    (
      db
        .prepare('SELECT p.participant_id, c.photo_path FROM sync_participants p JOIN sync_contacts c ON c.jid = p.jid WHERE c.photo_path IS NOT NULL')
        .all() as { participant_id: number; photo_path: string }[]
    ).map((r) => [r.participant_id, r.photo_path]),
  )
  return {
    chat: (id) => photoUrl(chats.get(id)),
    participant: (id) => photoUrl(participants.get(id)),
  }
}

/** A person's photo: the first of their participants that has one. */
export const personPhoto = (links: PhotoLinks, participantIds: number[]) => participantIds.map(links.participant).find(Boolean) ?? null
