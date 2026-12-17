import type { Db } from '../db/open.ts'

export interface MessageRow {
  id: number
  chat_id: number
  at: string
  kind: string
  body: string
  sender: string | null
  participant_id: number | null
}

/** A chat's messages in order, with sender names. */
export function chatMessages(db: Db, chatId: number, where = ''): MessageRow[] {
  return db
    .prepare(
      `SELECT m.id, m.chat_id, m.at, m.kind, m.body, p.display_name AS sender, m.participant_id
       FROM messages m LEFT JOIN participants p ON p.id = m.participant_id
       WHERE m.chat_id = ? ${where} ORDER BY m.at, m.ord, m.id`,
    )
    .all(chatId) as MessageRow[]
}

/** "16/03/2024 07:02" */
export const shortDate = (at: string) => `${at.slice(8, 10)}/${at.slice(5, 7)}/${at.slice(0, 4)} ${at.slice(11, 16)}`

/** One message as the models see it: id first, so answers can cite it. */
export const promptLine = (m: Pick<MessageRow, 'id' | 'at' | 'sender' | 'body'>) => `[m${m.id}] ${shortDate(m.at)} ${m.sender ?? 'sistema'}: ${m.body}`

export const chatName = (db: Db, chatId: number) => db.prepare('SELECT name FROM chats WHERE id = ?').pluck().get(chatId) as string

/** These messages in reading order (by chat, then time), with their chat's name. */
export function chatMessagesByIds(db: Db, ids: number[]): (MessageRow & { chat: string })[] {
  return db
    .prepare(
      `SELECT m.id, m.chat_id, m.at, m.kind, m.body, p.display_name AS sender, m.participant_id, c.name AS chat
       FROM messages m JOIN chats c ON c.id = m.chat_id LEFT JOIN participants p ON p.id = m.participant_id
       WHERE m.id IN (SELECT value FROM json_each(?)) ORDER BY m.chat_id, m.at, m.ord, m.id`,
    )
    .all(JSON.stringify(ids)) as (MessageRow & { chat: string })[]
}
