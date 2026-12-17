// Row <-> UI shape conversions at the IPC boundary.
import type { Db } from '../core/db/open.ts'
import type { Filters } from '../core/search/query.ts'
import { personFilter } from '../core/people/identity.ts'
import type { UiFilters, UiMessage } from '../shared/api.ts'
import { mediaOf, MEDIA_COLUMNS, type MediaColumns } from './media/uiMedia.ts'

export interface MessageRow extends MediaColumns {
  id: number
  chat_id: number
  participant_id: number | null
  at: string
  sec: number | null
  body: string
  kind: UiMessage['kind']
  media_type: string | null
}

/** Columns of `FROM messages` (no alias) that toUiMessage reads, media included. */
export const MESSAGE_COLUMNS = `id, chat_id, participant_id, at, sec, body, kind, media_type, ${MEDIA_COLUMNS}`

export const toUiMessage = (m: MessageRow): UiMessage => {
  const media = mediaOf(m)
  return {
    id: String(m.id),
    chatId: String(m.chat_id),
    senderId: m.participant_id === null ? 'sistema' : `p${m.participant_id}`,
    at: `${m.at}:${String(m.sec ?? 0).padStart(2, '0')}`,
    text: m.body,
    kind: m.kind,
    mediaType: m.media_type,
    ...(media ? { media } : {}),
  }
}

export function messagesByIds(db: Db, ids: (number | string)[]): UiMessage[] {
  if (!ids.length) return []
  const rows = db
    .prepare(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id IN (SELECT value FROM json_each(?)) ORDER BY at, ord`)
    .all(JSON.stringify(ids.map(Number))) as MessageRow[]
  return rows.map(toUiMessage)
}

export function toCoreFilters(db: Db, f: UiFilters): Filters {
  const out: Filters = {}
  // a person across every chat they are in, joined or not; "you" is every chat's you
  if (f.pessoa) Object.assign(out, personFilter(db, f.pessoa))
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
