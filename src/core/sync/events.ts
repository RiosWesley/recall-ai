// What the connection reports (history batches, live messages, contacts, groups, id mappings)
// applied to the stores. Messages are handed on, grouped by conversation, to `onMessages`.
import type { BaileysEventMap } from 'baileys'
import type { ContactBook } from './contacts.ts'
import type { ChatRegistry, ChatInput } from './chats.ts'
import { isIgnoredJid, normalizeJid } from './jid.ts'
import { seconds, toSyncMessage, type SyncMessage, type WaMessageLike } from './message.ts'

export interface DataSink {
  contacts: ContactBook
  chats: ChatRegistry
  /** messages of one batch, grouped by conversation jid */
  onMessages(byChat: Map<string, SyncMessage[]>): void
  /** history sync progress, 0-100, or null when it is over */
  onProgress(progress: number | null): void
}

type Events = Partial<BaileysEventMap>
type ContactLike = { id: string; lid?: string | null; phoneNumber?: string | null; name?: string | null; notify?: string | null; verifiedName?: string | null }
type ConversationLike = { id?: string | null; name?: string | null; displayName?: string | null; pnJid?: string | null; lidJid?: string | null; conversationTimestamp?: WaMessageLike['messageTimestamp'] }

export function applyEvents(sink: DataSink, events: Events) {
  const { contacts, chats } = sink
  const history = events['messaging-history.set']

  for (const m of history?.lidPnMappings ?? []) contacts.learn(m.lid, m.pn)
  const mapping = events['lid-mapping.update']
  if (mapping) contacts.learn(mapping.lid, mapping.pn)

  const people: ContactLike[] = [...(history?.contacts ?? []), ...(events['contacts.upsert'] ?? []), ...((events['contacts.update'] ?? []).filter((c) => c.id) as ContactLike[])]
  for (const c of people) contacts.upsert({ id: c.id, lid: c.lid, phoneNumber: c.phoneNumber, name: c.name, notify: c.notify ?? c.verifiedName })

  const conversations: ConversationLike[] = [...(history?.chats ?? []), ...(events['chats.upsert'] ?? [])]
  const found: ChatInput[] = []
  for (const c of conversations) {
    contacts.learn(c.lidJid, c.pnJid)
    const raw = normalizeJid(c.id)
    if (!raw || isIgnoredJid(raw)) continue
    found.push({ jid: contacts.canonical(raw), name: c.name ?? c.displayName ?? null, lastAt: seconds(c.conversationTimestamp) })
  }
  for (const g of [...(events['groups.upsert'] ?? []), ...(events['groups.update'] ?? [])]) {
    if (g.id && g.subject) found.push({ jid: g.id, name: g.subject })
  }
  if (found.length) chats.record(found)

  // the protobuf classes are read through the narrow shape message.ts declares
  const raw = [...(history?.messages ?? []), ...(events['messages.upsert']?.messages ?? [])] as unknown as WaMessageLike[]
  if (raw.length) sink.onMessages(group(raw, sink))

  if (history) sink.onProgress(history.isLatest || history.progress === 100 ? null : (history.progress ?? null))
  if (events['messaging-history.status']?.status === 'complete') sink.onProgress(null)
}

function group(raw: WaMessageLike[], { contacts, chats }: DataSink): Map<string, SyncMessage[]> {
  const byChat = new Map<string, SyncMessage[]>()
  const named = new Set<string>()
  for (const r of raw) {
    const m = toSyncMessage(r, contacts)
    if (!m) continue
    // the name a sender chose is how an unsaved contact is shown
    if (m.senderJid && m.pushName && !named.has(m.senderJid)) {
      named.add(m.senderJid)
      contacts.upsert({ id: m.senderJid, notify: m.pushName })
    }
    let list = byChat.get(m.chatJid)
    if (!list) byChat.set(m.chatJid, (list = []))
    list.push(m)
  }
  chats.record([...byChat].map(([jid, list]) => ({ jid, lastAt: Math.max(...list.map((m) => m.ts)) })))
  return byChat
}
