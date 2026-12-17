// Who sent a synced message, as a participant of the Recall chat it lands in. A sender already
// seen in that chat keeps its participant; a new one is matched against the names the chat already
// has (an export names people as the phone saved them, or by number), and only then created.
import type { Db } from '../db/open.ts'
import type { ContactBook } from './contacts.ts'
import { formatPhone, looksLikePhone, normName, samePhone } from './names.ts'

export interface SenderRef {
  fromMe: boolean
  /** canonical jid; null when fromMe */
  jid: string | null
  pushName: string | null
}

/** The jid under which "you" are remembered in sync_participants. */
export const SELF_KEY = 'self'

export function createParticipantResolver(db: Db, contacts: ContactBook, selfName: () => string | null) {
  const cached = db.prepare('SELECT participant_id FROM sync_participants WHERE chat_id = ? AND jid = ?').pluck()
  const remember = db.prepare('INSERT OR REPLACE INTO sync_participants (chat_id, jid, participant_id) VALUES (?, ?, ?)')
  const chatKind = db.prepare('SELECT kind FROM chats WHERE id = ?').pluck()
  const people = db.prepare('SELECT participant_id AS id, display_name AS name, is_self FROM participant_person WHERE chat_id = ?')
  const claimed = db.prepare('SELECT participant_id FROM sync_participants WHERE chat_id = ?').pluck()

  function create(chatId: number, wanted: string): number {
    const taken = db.prepare('SELECT 1 FROM participants WHERE chat_id = ? AND display_name = ?')
    let name = wanted
    for (let n = 2; taken.get(chatId, name); n++) name = `${wanted} (${n})`
    return Number(db.prepare('INSERT INTO participants (chat_id, display_name) VALUES (?, ?)').run(chatId, name).lastInsertRowid)
  }

  function self(chatId: number): number {
    const rows = people.all(chatId) as { id: number; name: string; is_self: number }[]
    const linked = rows.find((r) => r.is_self === 1)
    if (linked) return linked.id
    let person = db.prepare('SELECT id, name FROM people WHERE is_self = 1').get() as { id: number; name: string } | undefined
    if (!person) {
      const name = selfName() || 'Você'
      person = { id: Number(db.prepare('INSERT INTO people (name, is_self) VALUES (?, 1)').run(name).lastInsertRowid), name }
    }
    // the export may already have you under your own name, not yet linked
    const same = rows.find((r) => normName(r.name) === normName(person.name))
    const id = same?.id ?? create(chatId, person.name)
    db.prepare('UPDATE participants SET person_id = ? WHERE id = ?').run(person.id, id)
    return id
  }

  function other(chatId: number, sender: SenderRef): number {
    const info = contacts.get(sender.jid!)
    const taken = new Set(claimed.all(chatId) as number[])
    const others = (people.all(chatId) as { id: number; name: string; is_self: number }[]).filter((r) => r.is_self === 0)
    const free = others.filter((r) => !taken.has(r.id))
    const found =
      (info.phone && free.find((r) => looksLikePhone(r.name) && samePhone(r.name, info.phone))) ||
      (info.name && free.find((r) => normName(r.name) === normName(info.name))) ||
      // the name they chose counts only for someone not in your address book
      (!info.name && sender.pushName && free.find((r) => normName(r.name) === normName(sender.pushName))) ||
      // a direct chat has one other person: whoever wrote from the other side is them
      (chatKind.get(chatId) === 'direct' && others.length === 1 && free.length === 1 ? free[0] : undefined)
    if (found) return found.id
    const display = info.name ?? (info.phone ? formatPhone(info.phone) : null) ?? info.notify ?? sender.pushName ?? 'Contato sem nome'
    return create(chatId, display)
  }

  return function participantFor(chatId: number, sender: SenderRef): number {
    const key = sender.fromMe ? SELF_KEY : sender.jid
    if (!key) throw new Error('a message from someone else needs a sender')
    const known = cached.get(chatId, key) as number | undefined
    if (known !== undefined) return known
    const id = sender.fromMe ? self(chatId) : other(chatId, sender)
    remember.run(chatId, key, id)
    return id
  }
}

export type ParticipantResolver = ReturnType<typeof createParticipantResolver>
