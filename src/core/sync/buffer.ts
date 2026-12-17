// Messages WhatsApp sent for conversations the person has not chosen. They are never written to
// disk: they wait here, in memory and bounded, so that choosing a conversation in the same session
// brings its recent history right away. Closing the app or disconnecting drops them.
import type { SyncMessage } from './message.ts'

const PER_CHAT = 3000
const TOTAL = 60000

export class PendingBuffer {
  private byChat = new Map<string, SyncMessage[]>()
  private total = 0

  add(m: SyncMessage) {
    let list = this.byChat.get(m.chatJid)
    if (!list) this.byChat.set(m.chatJid, (list = []))
    list.push(m)
    this.total++
    if (list.length > PER_CHAT) this.drop(list, list.length - PER_CHAT)
    if (this.total > TOTAL) this.trimOldest()
  }

  count = (jid: string) => this.byChat.get(jid)?.length ?? 0

  peek = (jid: string): readonly SyncMessage[] => this.byChat.get(jid) ?? []

  take(jid: string): SyncMessage[] {
    const list = this.byChat.get(jid) ?? []
    this.byChat.delete(jid)
    this.total -= list.length
    return list
  }

  clear() {
    this.byChat.clear()
    this.total = 0
  }

  /** keeps the newest messages of a chat */
  private drop(list: SyncMessage[], n: number) {
    list.sort((a, b) => a.ts - b.ts).splice(0, n)
    this.total -= n
  }

  /** over the global bound, the chats that went quiet longest lose their messages first */
  private trimOldest() {
    const newest = (l: SyncMessage[]) => l.reduce((t, m) => Math.max(t, m.ts), 0)
    const chats = [...this.byChat].sort((a, b) => newest(a[1]) - newest(b[1]))
    for (const [jid] of chats) {
      if (this.total <= TOTAL) break
      this.take(jid)
    }
  }
}
