// Stored facts and events, read for Pessoas, Linha do tempo and Início. Nothing is generated here:
// every item comes back with the messages it was extracted from, and an item whose messages
// are gone is dropped rather than shown without evidence.
import type { Db } from '../db/open.ts'
import { INDEX_VERSION } from '../indexing/versions.ts'
import { identityOf } from './identity.ts'
import { nameKey } from './joins.ts'
import { matchParticipant } from '../indexing/enrichment.ts'
import { mentionResolver } from './mentions.ts'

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
  /** 'YYYY-MM-DD' it was said; '' for facts extracted before dates were kept */
  at: string
  category: string
  importance: number
  /** the later fact that made this one no longer current */
  replacedBy: number | null
}

const FACT = `SELECT f.id, f.chat_id, f.text, f.source_message_ids, coalesce(f.at, '') at, coalesce(f.category, 'outro') category, coalesce(f.importance, 2) importance,
  (SELECT l.other_id FROM fact_links l WHERE l.fact_id = f.id AND l.kind = 'replaced') replaced_by
  FROM facts f WHERE f.version = ? AND NOT EXISTS (SELECT 1 FROM fact_links l WHERE l.fact_id = f.id AND l.kind IN ('repeat', 'doubt'))`

interface FactRow {
  id: number
  chat_id: number
  text: string
  source_message_ids: string
  at: string
  category: string
  importance: number
  replaced_by: number | null
}

/** Newest first; a fact that only repeats another is left out, and so is one whose messages are gone. */
function toFacts(db: Db, rows: FactRow[]): StoredFact[] {
  const exists = senders(db, rows.flatMap((r) => ids(r.source_message_ids)))
  return rows.flatMap((r) => {
    const messageIds = ids(r.source_message_ids).filter((id) => exists.has(id))
    return messageIds.length ? [{ id: r.id, chatId: r.chat_id, text: r.text, messageIds, at: r.at, category: r.category, importance: r.importance, replacedBy: r.replaced_by }] : []
  })
}

export function personFacts(db: Db, key: string): StoredFact[] {
  const p = identityOf(db, key)
  if (!p) return []
  const own = db.prepare(`${FACT} AND f.participant_id IN (SELECT value FROM json_each(?))`).all(INDEX_VERSION.extract, JSON.stringify(p.participantIds)) as FactRow[]
  // what other chats say about this person by name, as decided per chat (mentions.ts)
  const owner = mentionResolver(db)
  const said = mentionRows(db).filter((r) => owner(r.chat_id, r.subject) === p.key)
  return toFacts(db, [...own, ...said].sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id))
}

const mentionRows = (db: Db) =>
  db.prepare(`SELECT f.subject, ${FACT.slice('SELECT '.length)} AND f.participant_id IS NULL AND f.subject IS NOT NULL ORDER BY f.at DESC, f.id DESC`).all(INDEX_VERSION.extract) as (FactRow & { subject: string })[]

/** People who never wrote in your chats but are talked about, by 'n:<normalised name>'. */
export interface Mentioned {
  key: string
  name: string
  facts: number
  chatIds: number[]
  last: string
}

const mentionedRows = (db: Db) =>
  db.prepare("SELECT f.subject, f.chat_id, coalesce(f.at, '') at FROM facts f WHERE f.version = ? AND f.participant_id IS NULL AND f.subject IS NOT NULL").all(INDEX_VERSION.extract) as {
    subject: string
    chat_id: number
    at: string
  }[]

export function listMentioned(db: Db): Mentioned[] {
  const out = new Map<string, Mentioned & { spellings: Map<string, number> }>()
  const owner = mentionResolver(db)
  for (const r of mentionedRows(db)) {
    // a name that is someone from your chats shows on that person's sheet instead
    if (owner(r.chat_id, r.subject)) continue
    const key = `n:${nameKey(r.subject)}`
    const m = out.get(key) ?? { key, name: r.subject, facts: 0, chatIds: [] as number[], last: '', spellings: new Map<string, number>() }
    m.facts++
    if (!m.chatIds.includes(r.chat_id)) m.chatIds.push(r.chat_id)
    if (r.at > m.last) m.last = r.at
    m.spellings.set(r.subject, (m.spellings.get(r.subject) ?? 0) + 1)
    out.set(key, m)
  }
  return [...out.values()].map(({ spellings, ...m }) => ({ ...m, name: [...spellings].sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.facts - a.facts || a.name.localeCompare(b.name))
}

export function mentionedFacts(db: Db, key: string): StoredFact[] {
  const owner = mentionResolver(db)
  return toFacts(db, mentionRows(db).filter((r) => `n:${nameKey(r.subject)}` === key && !owner(r.chat_id, r.subject)))
}

/** The stored text about who someone is, with the messages under the facts it was written from. */
export function aboutOf(db: Db, entity: string): { text: string; messageIds: number[]; nameHint: string | null } | null {
  const row = db.prepare("SELECT text, fact_ids, name_hint FROM profiles WHERE entity = ? AND text != ''").get(entity) as { text: string; fact_ids: string; name_hint: string | null } | undefined
  if (!row) return null
  const sources = db.prepare('SELECT source_message_ids FROM facts WHERE id IN (SELECT value FROM json_each(?))').pluck().all(row.fact_ids) as string[]
  const exists = senders(db, sources.flatMap(ids))
  // one message per fact is enough to show where the text comes from
  const messageIds = [...new Set(sources.flatMap((s) => ids(s).filter((id) => exists.has(id)).slice(0, 1)))]
  return messageIds.length ? { text: row.text, messageIds, nameHint: row.name_hint } : null
}

export interface StoredEvent {
  id: number
  chatId: number
  date: string
  title: string
  summary: string
  messageIds: number[]
  /** people (other than you) the event names, plus who wrote its source messages */
  personKeys: string[]
  importance: number
}

/** Turns the names an event lists into people (never you): the chat's own, else who the name is as a mention there. */
function namedPeople(db: Db) {
  const rows = db.prepare('SELECT chat_id, participant_id, display_name, person_key, is_self FROM participant_person').all() as { chat_id: number; participant_id: number; display_name: string; person_key: string; is_self: number }[]
  const byChat = Map.groupBy(rows, (r) => r.chat_id)
  const owner = mentionResolver(db)
  return (chatId: number, names: string[]) => {
    const list = byChat.get(chatId) ?? []
    const ids = new Map(list.map((r) => [r.display_name, r.participant_id]))
    return names.flatMap((n) => {
      const id = matchParticipant(n, ids)
      if (id === undefined) {
        const mentioned = owner(chatId, n)
        return mentioned ? [mentioned] : []
      }
      const p = list.find((r) => r.participant_id === id)
      return p && !p.is_self ? [p.person_key] : []
    })
  }
}

/** Every event, oldest first. */
export function listEvents(db: Db): StoredEvent[] {
  const rows = db
    .prepare("SELECT id, chat_id, date, title, summary, source_message_ids, coalesce(people, '[]') people, coalesce(importance, 2) importance FROM events WHERE version = ? ORDER BY date, id")
    .all(INDEX_VERSION.extract) as { id: number; chat_id: number; date: string; title: string; summary: string; source_message_ids: string; people: string; importance: number }[]
  const named = namedPeople(db)
  const who = senders(db, rows.flatMap((r) => ids(r.source_message_ids)))
  return rows.flatMap((r) => {
    const messageIds = ids(r.source_message_ids).filter((id) => who.has(id))
    if (!messageIds.length) return []
    const wrote = messageIds.flatMap((id) => (who.get(id)!.person_key && !who.get(id)!.is_self ? [who.get(id)!.person_key!] : []))
    const personKeys = [...new Set([...named(r.chat_id, JSON.parse(r.people) as string[]), ...wrote])]
    return [{ id: r.id, chatId: r.chat_id, date: r.date, title: r.title, summary: r.summary, messageIds, personKeys, importance: r.importance }]
  })
}
