// The address book WhatsApp shares with a linked device, and the jid book over it: which privacy
// id (lid) belongs to which phone number. Rows are keyed by the phone jid once it is known, so one
// person never ends up as two senders or two chats.
import type { Db } from '../db/open.ts'
import { isLidJid, isPhoneJid, normalizeJid, phoneOfJid } from './jid.ts'
import type { JidBook } from './message.ts'

export interface ContactInput {
  id: string
  lid?: string | null
  phoneNumber?: string | null
  /** the name saved in the phone's address book */
  name?: string | null
  /** the name the person chose on WhatsApp */
  notify?: string | null
}

export interface ContactInfo {
  jid: string
  phone: string | null
  name: string | null
  notify: string | null
}

export function createContactBook(db: Db): JidBook & {
  upsert(c: ContactInput): void
  get(jid: string): ContactInfo
} {
  const lidToPhone = new Map<string, string>(
    (db.prepare('SELECT lid, jid FROM sync_contacts WHERE lid IS NOT NULL AND jid != lid').all() as { lid: string; jid: string }[]).map((r) => [r.lid, r.jid]),
  )

  const canonical = (jid: string) => {
    const n = normalizeJid(jid) ?? jid
    return lidToPhone.get(n) ?? n
  }

  /**
   * The conversation filed under the lid moves to the phone jid, where new messages arrive from now on.
   * When both exist, the phone's row stays and takes the lid's choice to sync and its Recall chat if it
   * had none; otherwise a synced conversation left under the lid would stop getting messages. A lid row
   * linked to a different chat than the phone's is dropped: that chat stays in Recall, to merge by hand.
   */
  const moveChat = (lid: string, phone: string) => {
    const at = db.prepare('SELECT selected, chat_id, match_reason, photo_path FROM sync_chats WHERE jid = ?')
    const fromLid = at.get(lid) as { selected: number; chat_id: number | null; match_reason: string | null; photo_path: string | null } | undefined
    if (!fromLid) return
    if (!at.get(phone)) {
      db.prepare('UPDATE sync_chats SET jid = ? WHERE jid = ?').run(phone, lid)
      return
    }
    db.prepare('DELETE FROM sync_chats WHERE jid = ?').run(lid)
    db.prepare(
      `UPDATE sync_chats SET selected = max(selected, ?), chat_id = coalesce(chat_id, ?), match_reason = CASE WHEN chat_id IS NULL THEN ? ELSE match_reason END,
         photo_path = coalesce(photo_path, ?) WHERE jid = ?`,
    ).run(fromLid.selected, fromLid.chat_id, fromLid.match_reason, fromLid.photo_path, phone)
  }

  /** Everything filed under the lid moves to the phone jid; where both exist, the phone's row stays. */
  const moveLid = db.transaction((lid: string, phone: string) => {
    const lidRow = db.prepare('SELECT name, notify FROM sync_contacts WHERE jid = ?').get(lid) as { name: string | null; notify: string | null } | undefined
    const phoneRow = db.prepare('SELECT 1 FROM sync_contacts WHERE jid = ?').get(phone)
    db.prepare('UPDATE sync_contacts SET lid = NULL WHERE lid = ? AND jid != ?').run(lid, phone)
    if (phoneRow) {
      db.prepare('UPDATE sync_contacts SET lid = ?, name = coalesce(name, ?), notify = coalesce(notify, ?) WHERE jid = ?').run(lid, lidRow?.name ?? null, lidRow?.notify ?? null, phone)
      db.prepare('DELETE FROM sync_contacts WHERE jid = ?').run(lid)
    } else if (lidRow) {
      db.prepare('UPDATE sync_contacts SET jid = ?, lid = ? WHERE jid = ?').run(phone, lid, lid)
    } else {
      db.prepare('INSERT INTO sync_contacts (jid, lid) VALUES (?, ?)').run(phone, lid)
    }
    // the chat with that person, its senders and its messages, if any were filed under the lid
    moveChat(lid, phone)
    db.prepare('UPDATE OR IGNORE sync_participants SET jid = ? WHERE jid = ?').run(phone, lid)
    db.prepare('UPDATE OR IGNORE sync_messages SET chat_jid = ? WHERE chat_jid = ?').run(phone, lid)
  })

  const learn: JidBook['learn'] = (a, b) => {
    const x = normalizeJid(a)
    const y = normalizeJid(b)
    if (!x || !y) return
    const [lid, phone] = isLidJid(x) && isPhoneJid(y) ? [x, y] : isLidJid(y) && isPhoneJid(x) ? [y, x] : [null, null]
    if (!lid || !phone || lidToPhone.get(lid) === phone) return
    moveLid(lid, phone)
    lidToPhone.set(lid, phone)
  }

  const upsertRow = db.prepare(
    `INSERT INTO sync_contacts (jid, name, notify) VALUES (@jid, @name, @notify)
     ON CONFLICT (jid) DO UPDATE SET name = coalesce(excluded.name, name), notify = coalesce(excluded.notify, notify)`,
  )

  return {
    learn,
    canonical,
    upsert(c) {
      const id = normalizeJid(c.id)
      if (!id) return
      const phone = normalizeJid(c.phoneNumber) ?? (isPhoneJid(id) ? id : null)
      const lid = normalizeJid(c.lid) ?? (isLidJid(id) ? id : null)
      if (lid && phone) learn(lid, phone)
      const jid = canonical(phone ?? id)
      upsertRow.run({ jid, name: c.name?.trim() || null, notify: c.notify?.trim() || null })
    },
    get(jid) {
      const key = canonical(jid)
      const row = db.prepare('SELECT name, notify FROM sync_contacts WHERE jid = ?').get(key) as { name: string | null; notify: string | null } | undefined
      return { jid: key, phone: phoneOfJid(key), name: row?.name ?? null, notify: row?.notify ?? null }
    },
  }
}

export type ContactBook = ReturnType<typeof createContactBook>
