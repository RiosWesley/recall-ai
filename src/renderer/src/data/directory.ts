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

// No circles in real data: a chat or person colour is a stable pick from its id, never a label.
const CHAT_FAMILIES: Family[] = ['clay', 'iris', 'fjord', 'pine', 'bordeaux']
const familyFor = (id: string) => CHAT_FAMILIES[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % CHAT_FAMILIES.length]

export const chatById = new Map<string, Chat>()
/** by participant id ('p12') and by person id ('h3'): a joined person answers to both */
export const personById = new Map<string, Person>()
export let chats: Chat[] = []
/** one entry per person (joined participants count once), most messages first */
export let people: Person[] = []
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
  const byPerson = new Map<string, Person>()
  for (const c of chats) {
    chatById.set(c.id, c)
    for (const p of c.participants) {
      // a colour per person, so someone keeps it in every chat they are in
      const person = { ...p, isUser: p.isSelf, family: familyFor(p.personId) }
      personById.set(p.id, person)
      const whole = byPerson.get(p.personId)
      // a person joined across chats shows the first photo any of their chats has
      byPerson.set(p.personId, whole ? { ...whole, messages: whole.messages + p.messages, photo: whole.photo ?? p.photo } : { ...person, id: p.personId })
    }
  }
  people = [...byPerson.values()].sort((a, b) => b.messages - a.messages)
  for (const p of people) personById.set(p.id, p)
  selfName = overview.selfName
  today = overview.today
  version++
  listeners.forEach((l) => l())
}

recall.on('data:changed', () => void loadDirectory())

// Finished work changes what the chats hold (facts, summaries, moments) without an import, so the
// counts reload when a job is done. Progress pushes come every 150ms; this looks at most once a second.
let doneJobs = -1
let checking: ReturnType<typeof setTimeout> | null = null
recall.on('jobs:changed', () => {
  checking ??= setTimeout(async () => {
    try {
      const done = (await recall.invoke('jobs:list')).filter((j) => j.status === 'done').length
      if (done !== doneJobs) await loadDirectory()
      doneJobs = done
    } finally {
      checking = null
    }
  }, 1000)
})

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
