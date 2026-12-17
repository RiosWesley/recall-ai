// The conversations WhatsApp reports, which of them the person chose to keep in sync, and the
// Recall chat each one merges into. Nothing is chosen by default.
import type { Db } from '../db/open.ts'
import type { ContactBook } from './contacts.ts'
import { isGroupJid } from './jid.ts'
import { matchChat, type MatchReason, type RecentText } from './match.ts'
import { formatPhone } from './names.ts'

export interface ChatInput {
  jid: string
  name?: string | null
  /** unix seconds of the last activity */
  lastAt?: number | null
}

export interface SyncChatRow {
  jid: string
  name: string
  kind: 'group' | 'direct'
  lastAt: number | null
  selected: boolean
  /** the Recall chat it merges into, once chosen and decided */
  chatId: number | null
  chatName: string | null
  reason: MatchReason | null
  photoPath: string | null
}

export function createChatRegistry(db: Db, contacts: ContactBook) {
  const upsert = db.prepare(
    `INSERT INTO sync_chats (jid, name, kind, last_at) VALUES (@jid, @name, @kind, @lastAt)
     ON CONFLICT (jid) DO UPDATE SET name = coalesce(excluded.name, name), last_at = max(coalesce(excluded.last_at, 0), coalesce(last_at, 0))`,
  )

  /** Group subject, else the contact's saved name, the name they chose, or the number. */
  function nameOf(jid: string, stored: string | null): string {
    if (isGroupJid(jid)) return stored || 'Grupo sem nome'
    const c = contacts.get(jid)
    return c.name ?? stored ?? c.notify ?? (c.phone ? formatPhone(c.phone) : 'Contato sem nome')
  }

  const row = (r: Record<string, unknown>): SyncChatRow => ({
    jid: r.jid as string,
    name: nameOf(r.jid as string, r.name as string | null),
    kind: r.kind as 'group' | 'direct',
    lastAt: r.last_at as number | null,
    selected: r.selected === 1,
    chatId: r.chat_id as number | null,
    chatName: r.chat_name as string | null,
    reason: r.match_reason as MatchReason | null,
    photoPath: r.photo_path as string | null,
  })
  const SELECT = 'SELECT s.*, c.name AS chat_name FROM sync_chats s LEFT JOIN chats c ON c.id = s.chat_id'

  return {
    record(chats: ChatInput[]) {
      db.transaction(() => {
        for (const c of chats) {
          upsert.run({ jid: c.jid, name: c.name?.trim() || null, kind: isGroupJid(c.jid) ? 'group' : 'direct', lastAt: c.lastAt ?? null })
        }
      })()
    },

    list(): SyncChatRow[] {
      return (db.prepare(`${SELECT} ORDER BY s.selected DESC, coalesce(s.last_at, 0) DESC, s.jid`).all() as Record<string, unknown>[]).map(row)
    },

    get(jid: string): SyncChatRow | null {
      const r = db.prepare(`${SELECT} WHERE s.jid = ?`).get(jid) as Record<string, unknown> | undefined
      return r ? row(r) : null
    },

    selectedJids: () => new Set(db.prepare('SELECT jid FROM sync_chats WHERE selected = 1').pluck().all() as string[]),

    /**
     * Turns syncing a conversation on or off. Turning it on decides, once, which Recall chat it
     * merges into; `recent` are messages WhatsApp already sent for it, the strongest evidence.
     */
    choose(jid: string, on: boolean, recent: RecentText[] = []) {
      const current = this.get(jid)
      if (!current) throw new Error('Conversa desconhecida.')
      if (!on) {
        db.prepare('UPDATE sync_chats SET selected = 0 WHERE jid = ?').run(jid)
        return
      }
      if (current.chatId !== null) {
        db.prepare('UPDATE sync_chats SET selected = 1 WHERE jid = ?').run(jid)
        return
      }
      const c = contacts.get(jid)
      const m = matchChat(db, { jid, kind: current.kind, name: current.kind === 'group' ? current.name : c.name, phone: c.phone }, recent)
      db.prepare('UPDATE sync_chats SET selected = 1, chat_id = ?, match_reason = ? WHERE jid = ?').run(m.chatId, m.reason, jid)
    },

    /** The Recall chat for a chosen conversation, created when its first messages arrive. */
    ensureChat(jid: string): number {
      const current = this.get(jid)
      if (!current) throw new Error('Conversa desconhecida.')
      if (current.chatId !== null) return current.chatId
      const chatId = Number(db.prepare('INSERT INTO chats (name, kind) VALUES (?, ?)').run(current.name, current.kind).lastInsertRowid)
      db.prepare('UPDATE sync_chats SET chat_id = ? WHERE jid = ?').run(chatId, jid)
      return chatId
    },

    setPhoto(jid: string, path: string | null) {
      db.prepare('UPDATE sync_chats SET photo_path = ? WHERE jid = ?').run(path, jid)
    },
  }
}

export type ChatRegistry = ReturnType<typeof createChatRegistry>
