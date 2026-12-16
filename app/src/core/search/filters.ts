import type { Db } from '../db/open.ts'
import type { Filters } from './query.ts'

/** SQL conditions on `m` (messages) for a filter set. */
export function filterSql(db: Db, f: Filters, m = 'm'): { where: string; params: unknown[] } {
  const where: string[] = []
  const params: unknown[] = []
  if (f.chatId !== undefined) where.push(`${m}.chat_id = ?`), params.push(f.chatId)
  if (f.from) where.push(`${m}.at >= ?`), params.push(f.from)
  if (f.to) where.push(`${m}.at < ?`), params.push(`${f.to}T99`)
  if (f.participantIds?.length) {
    // a person: what they wrote, plus everything in direct chats with them
    const ids = f.participantIds.map(Number).join(',')
    where.push(
      `(${m}.participant_id IN (${ids}) OR ${m}.chat_id IN (SELECT p.chat_id FROM participants p JOIN chats c ON c.id = p.chat_id WHERE p.id IN (${ids}) AND c.kind = 'direct'))`,
    )
  }
  if (f.sender) {
    const self = selfParticipants(db).join(',') || '-1'
    where.push(f.sender === 'self' ? `${m}.participant_id IN (${self})` : `(${m}.participant_id IS NOT NULL AND ${m}.participant_id NOT IN (${self}))`)
  }
  return { where: where.length ? `AND ${where.join(' AND ')}` : '', params }
}

export const selfParticipants = (db: Db) =>
  db.prepare('SELECT p.id FROM participants p JOIN people x ON x.id = p.person_id WHERE x.is_self = 1').pluck().all() as number[]
