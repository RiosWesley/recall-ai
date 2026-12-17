// The WhatsApp connection over IPC: the controller's state in the shapes the renderer reads.
import type { SyncController } from '../../core/sync/controller.ts'
import { phoneOfJid } from '../../core/sync/jid.ts'
import { formatPhone } from '../../core/sync/names.ts'
import type { Api, UiSyncChat, UiSyncStatus } from '../../shared/api.ts'
import { photoUrl } from './photoLinks.ts'

export type SyncChannels = 'sync:status' | 'sync:chats' | 'sync:connect' | 'sync:cancel' | 'sync:choose' | 'sync:now' | 'sync:disconnect'
export type SyncHandlers = { [C in SyncChannels]: (...args: Parameters<Api[C]>) => ReturnType<Api[C]> | Promise<ReturnType<Api[C]>> }

const iso = (sec: number | null) => (sec ? new Date(sec * 1000).toISOString() : null)

export function toUiStatus(s: ReturnType<SyncController['status']>): UiSyncStatus {
  const phone = phoneOfJid(s.account?.jid)
  return {
    phase: s.phase,
    qr: s.qr,
    account: s.account ? { name: s.account.name, phone: phone ? formatPhone(phone) : null } : null,
    message: s.message,
    progress: s.progress,
    busy: s.busy,
    consentAt: s.consentAt,
    lastPass: s.lastPass ? { at: s.lastPass.finishedAt ?? s.lastPass.startedAt, added: s.lastPass.added, merged: s.lastPass.merged, chats: s.lastPass.chats, error: s.lastPass.error } : null,
    sinceLastPass: s.sinceLastPass,
    selected: s.selected,
    nextAt: s.nextAt,
  }
}

export function toUiChats(rows: ReturnType<SyncController['chats']>): UiSyncChat[] {
  return rows.map((c) => ({
    jid: c.jid,
    name: c.name,
    kind: c.kind === 'group' ? 'grupo' : 'direta',
    lastAt: iso(c.lastAt),
    selected: c.selected,
    merge: c.reason ? { chatId: c.chatId === null ? null : String(c.chatId), chatName: c.chatName, reason: c.reason } : null,
    photo: photoUrl(c.photoPath),
    waiting: c.waiting,
  }))
}

export function createSyncHandlers(sync: SyncController): SyncHandlers {
  return {
    'sync:status': () => toUiStatus(sync.status()),
    'sync:chats': () => toUiChats(sync.chats()),
    async 'sync:connect'(accepted) {
      await sync.connect(accepted)
      return toUiStatus(sync.status())
    },
    'sync:cancel': () => sync.cancel(),
    'sync:choose': (jid, on) => sync.choose(jid, on),
    // a pass can take a minute or two: the screen follows it through sync:changed
    'sync:now'() {
      void sync.syncNow()
    },
    'sync:disconnect': () => sync.disconnect(),
  }
}
