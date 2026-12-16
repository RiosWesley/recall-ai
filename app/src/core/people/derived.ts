// Stored facts and events, read for Pessoas, Linha do tempo and Início. Nothing is generated here:
// every item comes back with the messages it was extracted from, and an item whose messages
// are gone is dropped rather than shown without evidence.
import type { Db } from '../db/open.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { identityOf } from './identity.ts'

const ids = (json: string) => JSON.parse(json) as number[]

/** Which of these message ids exist, and who (person key, self flag) sent each. */
function senders(db: Db, messageIds: number[]) {
  const rows = db
    .prepare(
      `SELECT m.id, v.person_key, v.is_self FROM messages m LEFT JOIN participant_person v ON v.participant_id = m.participant_id
       WHERE m.id IN (SELECT value FROM json_each(?))`,
    )
    .all(JSON.stringify(messageIds)) as { id: number; person_key: string | null; is_self: number | null }[]
  return new Map(rows.map((r) => [r.id, r]))
}

export interface StoredFact {
  id: number
  chatId: number
  text: string
  messageIds: number[]
}

export function personFacts(db: Db, key: string): StoredFact[] {
  const p = identityOf(db, key)
  if (!p) return []
  const rows = db
    .prepare(
      `SELECT id, chat_id, text, source_message_ids FROM facts
       WHERE version = ? AND participant_id IN (SELECT value FROM json_each(?)) ORDER BY period DESC, id`,
    )
    .all(INDEX_VERSION.extract, JSON.stringify(p.participantIds)) as { id: number; chat_id: number; text: string; source_message_ids: string }[]
  const exists = senders(db, rows.flatMap((r) => ids(r.source_message_ids)))
  return rows.flatMap((r) => {
    const messageIds = ids(r.source_message_ids).filter((id) => exists.has(id))
    return messageIds.length ? [{ id: r.id, chatId: r.chat_id, text: r.text, messageIds }] : []
  })
}

export interface StoredEvent {
  id: number
  chatId: number
  date: string
  title: string
  summary: string
  messageIds: number[]
  /** people (other than you) who wrote the source messages: events store no people of their own */
  personKeys: string[]
}

/** Every event, oldest first. */
export function listEvents(db: Db): StoredEvent[] {
  const rows = db
    .prepare('SELECT id, chat_id, date, title, summary, source_message_ids FROM events WHERE version = ? ORDER BY date, id')
    .all(INDEX_VERSION.extract) as { id: number; chat_id: number; date: string; title: string; summary: string; source_message_ids: string }[]
  const who = senders(db, rows.flatMap((r) => ids(r.source_message_ids)))
  return rows.flatMap((r) => {
    const messageIds = ids(r.source_message_ids).filter((id) => who.has(id))
    if (!messageIds.length) return []
    const personKeys = [...new Set(messageIds.flatMap((id) => (who.get(id)!.person_key && !who.get(id)!.is_self ? [who.get(id)!.person_key!] : [])))]
    return [{ id: r.id, chatId: r.chat_id, date: r.date, title: r.title, summary: r.summary, messageIds, personKeys }]
  })
}
