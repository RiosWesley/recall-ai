// Row <-> UI shape conversions at the IPC boundary.
import type { Db } from '../core/db/open.ts'
import type { Filters } from '../core/search/query.ts'
import { selfParticipants } from '../core/search/filters.ts'
import type { UiFilters, UiMessage } from '../shared/api.ts'

export interface MessageRow {
  id: number
  chat_id: number
  participant_id: number | null
  at: string
  sec: number | null
  body: string
  kind: UiMessage['kind']
  media_type: string | null
}

export const MESSAGE_COLUMNS = 'id, chat_id, participant_id, at, sec, body, kind, media_type'

export const toUiMessage = (m: MessageRow): UiMessage => ({
  id: String(m.id),
  chatId: String(m.chat_id),
  senderId: m.participant_id === null ? 'sistema' : `p${m.participant_id}`,
  at: `${m.at}:${String(m.sec ?? 0).padStart(2, '0')}`,
  text: m.body,
  kind: m.kind,
  mediaType: m.media_type,
})

export function messagesByIds(db: Db, ids: (number | string)[]): UiMessage[] {
  if (!ids.length) return []
  const rows = db
    .prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id IN (SELECT value FROM json_each(?)) ORDER BY at, ord`)
    .all(JSON.stringify(ids.map(Number))) as MessageRow[]
  return rows.map(toUiMessage)
}

const participantNum = (id: string) => Number(id.replace(/^p/, ''))

export function toCoreFilters(db: Db, f: UiFilters): Filters {
  const out: Filters = {}
  if (f.pessoa) {
    const id = participantNum(f.pessoa)
    const self = selfParticipants(db)
    // "you" across every chat, not only the chat this participant row came from
    if (self.includes(id)) out.sender = 'self'
    else out.participantIds = [id]
  }
  if (f.conversa) out.chatId = Number(f.conversa)
  if (f.de) out.from = f.de
  if (f.ate) out.to = f.ate
  if (f.enviou) out.sender = f.enviou === 'voce' ? 'self' : 'others'
  return out
}

export function toUiFilters(f: Filters): UiFilters {
  const out: UiFilters = {}
  if (f.from) out.de = f.from
  if (f.to) out.ate = f.to
  if (f.sender) out.enviou = f.sender === 'self' ? 'voce' : 'outros'
  if (f.chatId !== undefined) out.conversa = String(f.chatId)
  return out
}
