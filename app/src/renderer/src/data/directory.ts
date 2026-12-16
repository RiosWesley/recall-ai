// Chats and participants, kept in memory for synchronous lookups (names, colours).
// Loaded before the first render and reloaded whenever an import changes data.
import { useSyncExternalStore } from 'react'
import type { Family } from '../components/Orb/families'
import type { UiChat, UiMessage, UiParticipant } from '../../../shared/api.ts'
import { recall } from './bridge'

export type Message = UiMessage
export type Chat = UiChat & { memberIds: string[]; family: Family }
export interface Person extends UiParticipant {
  family: Family
  isUser: boolean
}

// Real chats have no circles yet: a chat's colour is a stable pick from its id, never a label.
const CHAT_FAMILIES: Family[] = ['clay', 'iris', 'fjord', 'pine', 'bordeaux']
const familyFor = (id: string) => CHAT_FAMILIES[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % CHAT_FAMILIES.length]

export const chatById = new Map<string, Chat>()
export const personById = new Map<string, Person>()
export let chats: Chat[] = []
/** the user's own name, as they confirmed it on import */
export let selfName: string | null = null
/** the main process's local date, 'YYYY-MM-DD' */
export let today = ''

let version = 0
const listeners = new Set<() => void>()

export async function loadDirectory() {
  const [list, overview] = await Promise.all([recall.invoke('chats:list'), recall.invoke('app:overview')])
  chatById.clear()
  personById.clear()
  chats = list.map((c) => ({ ...c, memberIds: c.participants.map((p) => p.id), family: familyFor(c.id) }))
  for (const c of chats) {
    chatById.set(c.id, c)
    for (const p of c.participants) personById.set(p.id, { ...p, isUser: p.isSelf, family: c.family })
  }
  selfName = overview.selfName
  today = overview.today
  version++
  listeners.forEach((l) => l())
}

recall.on('data:changed', () => void loadDirectory())

/** Re-renders the caller when chats or participants change. */
export const useDirectory = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => version,
  )

export const isSelf = (senderId: string) => personById.get(senderId)?.isUser ?? false
export const senderName = (senderId: string) =>
  senderId === 'sistema' ? 'WhatsApp' : isSelf(senderId) ? 'Você' : (personById.get(senderId)?.name ?? 'Alguém')
export const chatName = (id: string) => chatById.get(id)?.name ?? ''
