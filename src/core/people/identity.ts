// One person across chats. A participant is one name in one chat; linking participants to a
// `people` row makes them one person, and only ever because the user confirmed it.
// Keys: 'h<people.id>' for a linked person, 'p<participants.id>' for a participant on its own.
// Everything per person (search filter, counts, Pessoas, timeline) resolves through here and
// the participant_person view (migration 5).
import type { Db } from '../db/open.ts'
import type { Filters } from '../search/query.ts'

export type PersonKey = string

/** The key a participant or person currently has. An old 'p12' still finds 'h3' after a join. */
export function resolveKey(db: Db, key: string): PersonKey | null {
  return (db.prepare("SELECT person_key FROM participant_person WHERE person_key = ? OR 'p' || participant_id = ? LIMIT 1").pluck().get(key, key) as string | undefined) ?? null
}

export interface Identity {
  key: PersonKey
  name: string
  isSelf: boolean
  participantIds: number[]
  chatIds: number[]
}

export function identityOf(db: Db, key: string): Identity | null {
  const k = resolveKey(db, key)
  if (!k) return null
  const rows = db.prepare('SELECT participant_id, chat_id, name, is_self FROM participant_person WHERE person_key = ? ORDER BY participant_id').all(k) as {
    participant_id: number
    chat_id: number
    name: string
    is_self: number
  }[]
  return { key: k, name: rows[0].name, isSelf: rows[0].is_self === 1, participantIds: rows.map((r) => r.participant_id), chatIds: [...new Set(rows.map((r) => r.chat_id))] }
}

/** Search filters for one person: what they wrote anywhere, plus your direct chats with them. */
export function personFilter(db: Db, key: string): Filters {
  const p = identityOf(db, key)
  if (!p) return { participantIds: [-1] }
  return p.isSelf ? { sender: 'self' } : { participantIds: p.participantIds }
}

export interface PersonRow extends Identity {
  /** messages written, all time */
  messages: number
  /** messages written inside the requested scope */
  scoped: number
  first: string | null
  last: string | null
}

/** Everyone, grouped by person. One grouped query over the (participant_id, at) index. */
export function listPeople(db: Db, scope: { since?: string; chatId?: number } = {}): PersonRow[] {
  const rows = db
    .prepare(
      `SELECT v.person_key, v.name, v.is_self, v.participant_id, v.chat_id, s.n, s.first, s.last
       FROM participant_person v
       LEFT JOIN (SELECT participant_id, count(*) n, min(at) first, max(at) last FROM messages WHERE participant_id IS NOT NULL GROUP BY participant_id) s
         ON s.participant_id = v.participant_id`,
    )
    .all() as { person_key: string; name: string; is_self: number; participant_id: number; chat_id: number; n: number | null; first: string | null; last: string | null }[]
  const scoped = new Map<number, number>()
  if (scope.since || scope.chatId !== undefined) {
    const where = [scope.since ? 'at >= @since' : '', scope.chatId !== undefined ? 'chat_id = @chatId' : ''].filter(Boolean).join(' AND ')
    const counts = db.prepare(`SELECT participant_id, count(*) n FROM messages WHERE participant_id IS NOT NULL AND ${where} GROUP BY participant_id`).all(scope) as {
      participant_id: number
      n: number
    }[]
    for (const c of counts) scoped.set(c.participant_id, c.n)
  }
  const out = new Map<string, PersonRow>()
  for (const r of rows) {
    const p = out.get(r.person_key) ?? { key: r.person_key, name: r.name, isSelf: r.is_self === 1, participantIds: [], chatIds: [], messages: 0, scoped: 0, first: null, last: null }
    p.participantIds.push(r.participant_id)
    if (!p.chatIds.includes(r.chat_id)) p.chatIds.push(r.chat_id)
    p.messages += r.n ?? 0
    p.scoped += scope.since || scope.chatId !== undefined ? (scoped.get(r.participant_id) ?? 0) : (r.n ?? 0)
    if (r.first && (!p.first || r.first < p.first)) p.first = r.first
    if (r.last && (!p.last || r.last > p.last)) p.last = r.last
    out.set(r.person_key, p)
  }
  return [...out.values()].sort((a, b) => b.messages - a.messages)
}
