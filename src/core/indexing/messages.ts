import type { Db } from '../db/open.ts'
import { DERIVED_COLUMNS, JOIN_DERIVED, readableBody } from '../media/content.ts'

export interface MessageRow {
  id: number
  chat_id: number
  at: string
  kind: string
  /** what the message says: the typed text, or for a media message that was read, its labelled transcription or description */
  body: string
  sender: string | null
  participant_id: number | null
  /** a media message whose file was read: its body is derived text */
  derived?: boolean
}

type Raw = Omit<MessageRow, 'derived'> & { derived_text: string | null; derived_ext: string | null }
const toRow = ({ derived_text, derived_ext, ...m }: Raw): MessageRow => {
  const derived = m.kind === 'media' && !!derived_text
  return derived ? { ...m, body: readableBody({ ...m, derived_text, derived_ext }), derived } : m
}

/** Messages that carry something to read: typed text, or media a model transcribed or described. */
export const READABLE = "(m.kind = 'text' OR (m.kind = 'media' AND dt.text IS NOT NULL))"

/** A chat's messages in order, with sender names. */
export function chatMessages(db: Db, chatId: number, where = ''): MessageRow[] {
  return (
    db
      .prepare(
        `SELECT m.id, m.chat_id, m.at, m.kind, m.body, p.display_name AS sender, m.participant_id, ${DERIVED_COLUMNS}
       FROM messages m LEFT JOIN participants p ON p.id = m.participant_id ${JOIN_DERIVED}
       WHERE m.chat_id = ? ${where} ORDER BY m.at, m.ord, m.id`,
      )
      .all(chatId) as Raw[]
  ).map(toRow)
}

/** "16/03/2024 07:02" */
export const shortDate = (at: string) => `${at.slice(8, 10)}/${at.slice(5, 7)}/${at.slice(0, 4)} ${at.slice(11, 16)}`

/** One message as the models see it: id first, so answers can cite it. */
export const promptLine = (m: Pick<MessageRow, 'id' | 'at' | 'sender' | 'body'>) => `[m${m.id}] ${shortDate(m.at)} ${m.sender ?? 'sistema'}: ${m.body}`

export const chatName = (db: Db, chatId: number) => db.prepare('SELECT name FROM chats WHERE id = ?').pluck().get(chatId) as string

/** These messages in reading order (by chat, then time), with their chat's name. */
export function chatMessagesByIds(db: Db, ids: number[]): (MessageRow & { chat: string })[] {
  return (
    db
      .prepare(
        `SELECT m.id, m.chat_id, m.at, m.kind, m.body, p.display_name AS sender, m.participant_id, c.name AS chat, ${DERIVED_COLUMNS}
       FROM messages m JOIN chats c ON c.id = m.chat_id LEFT JOIN participants p ON p.id = m.participant_id ${JOIN_DERIVED}
       WHERE m.id IN (SELECT value FROM json_each(?)) ORDER BY m.chat_id, m.at, m.ord, m.id`,
      )
      .all(JSON.stringify(ids)) as (Raw & { chat: string })[]
  ).map((r) => toRow(r) as MessageRow & { chat: string })
}
