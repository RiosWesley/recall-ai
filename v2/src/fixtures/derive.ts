import type { Chat, Message } from './types.ts'
import { data } from './index.ts'

// Graph and stats are derived from messages, never stored.

export interface MessageFilter {
  /** ISO date lower bound (inclusive) */
  since?: string
  chatId?: string
}

export function filterMessages({ since, chatId }: MessageFilter = {}): Message[] {
  return data.messages.filter((m) => (!since || m.at >= since) && (!chatId || m.chatId === chatId))
}

export interface Edge {
  a: string
  b: string
  /** chats both are members of */
  sharedChatIds: string[]
  /** times one answered the other directly (consecutive messages within 3h) */
  replies: number
  weight: number
}

const THREE_HOURS = 3 * 3600 * 1000

export function deriveEdges(messages: Message[], chats: Chat[] = data.chats): Edge[] {
  const activeChats = new Set(messages.map((m) => m.chatId))
  const edges = new Map<string, Edge>()
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)
  const get = (a: string, b: string) => {
    const k = key(a, b)
    let e = edges.get(k)
    if (!e) {
      const [x, y] = k.split('|')
      e = { a: x, b: y, sharedChatIds: [], replies: 0, weight: 0 }
      edges.set(k, e)
    }
    return e
  }
  for (const chat of chats) {
    if (!activeChats.has(chat.id)) continue
    const ids = chat.memberIds
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) get(ids[i], ids[j]).sharedChatIds.push(chat.id)
  }
  const byChat = Map.groupBy(messages, (m) => m.chatId)
  for (const list of byChat.values()) {
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1]
      const cur = list[i]
      if (prev.senderId !== cur.senderId && Date.parse(cur.at) - Date.parse(prev.at) < THREE_HOURS) {
        get(prev.senderId, cur.senderId).replies++
      }
    }
  }
  for (const e of edges.values()) e.weight = e.sharedChatIds.length + e.replies
  return [...edges.values()]
}

export interface PersonStats {
  sent: number
  /** messages by the person plus the user's messages in their direct chat */
  volume: number
  sharedChatIds: string[]
  first?: string
  last?: string
}

export function personStats(personId: string, messages: Message[], chats: Chat[] = data.chats): PersonStats {
  const sharedChatIds = chats.filter((c) => c.memberIds.includes(personId) && c.memberIds.includes(data.userId)).map((c) => c.id)
  const direct = new Set(chats.filter((c) => c.kind === 'direta' && c.memberIds.includes(personId)).map((c) => c.id))
  let sent = 0
  let volume = 0
  let first: string | undefined
  let last: string | undefined
  for (const m of messages) {
    const mine = m.senderId === personId
    if (mine) sent++
    if (mine || direct.has(m.chatId)) {
      volume++
      if (!first || m.at < first) first = m.at
      if (!last || m.at > last) last = m.at
    }
  }
  return { sent, volume, sharedChatIds, first, last }
}

/** Applies accepted merges: every alias id is rewritten to its canonical person id. */
export function applyAliases(alias: Map<string, string>, messages: Message[] = data.messages, chats: Chat[] = data.chats) {
  if (!alias.size) return { messages, chats }
  const to = (id: string) => alias.get(id) ?? id
  return {
    messages: messages.map((m) => (alias.has(m.senderId) ? { ...m, senderId: to(m.senderId) } : m)),
    chats: chats.map((c) => ({ ...c, memberIds: [...new Set(c.memberIds.map(to))] })),
  }
}
