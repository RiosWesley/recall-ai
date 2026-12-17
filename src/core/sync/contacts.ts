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
    const chatAtPhone = db.prepare('SELECT 1 FROM sync_chats WHERE jid = ?').get(phone)
    if (chatAtPhone) db.prepare('DELETE FROM sync_chats WHERE jid = ? AND chat_id IS NULL').run(lid)
    else db.prepare('UPDATE sync_chats SET jid = ? WHERE jid = ?').run(phone, lid)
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
