// Screenshots only. RECALL_SYNC_PREVIEW=<estado> replaces the WhatsApp connection with a fake one
// that never opens a socket, so each screen state can be photographed without pairing an account.
// States: aviso, qr, conectando, conectado, erro, saiu. Never set in normal use.
import type { Db } from '../../core/db/open.ts'
import type { UiSyncChat, UiSyncStatus } from '../../shared/api.ts'
import type { SyncHandlers } from './syncService.ts'

const NAMES = ['Grupo da corrida', 'Tia Lúcia', 'Rafa Moreira', 'Trabalho: projeto novo', 'Condomínio bloco B', 'Bruno Teixeira', 'Família', 'Clara Nunes Vieira']

export function previewSync(db: Db, state: string, changed: () => void): SyncHandlers {
  const now = Date.now()
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString()
  const existing = db.prepare('SELECT id, name, kind FROM chats ORDER BY id LIMIT 3').all() as { id: number; name: string; kind: string }[]
  const chats: UiSyncChat[] = NAMES.map((name, i) => ({
    jid: `preview-${i}`,
    name: existing[i]?.name ?? name,
    kind: (existing[i]?.kind ?? (i % 3 === 0 ? 'group' : 'direct')) === 'group' ? 'grupo' : 'direta',
    lastAt: hoursAgo(i * 7 + 1),
    selected: i < 3,
    merge: i < 3 ? (existing[i] ? { chatId: String(existing[i].id), chatName: existing[i].name, reason: existing[i].kind === 'group' ? (i ? 'nome' : 'mensagens') : 'telefone' } : { chatId: null, chatName: null, reason: 'nova' }) : null,
    photo: null,
    waiting: i < 3 ? 0 : 40 - i * 4,
  }))

  const base: UiSyncStatus = {
    phase: 'desligado',
    qr: null,
    account: null,
    message: null,
    progress: null,
    busy: false,
    consentAt: null,
    lastPass: null,
    sinceLastPass: 0,
    selected: chats.filter((c) => c.selected).length,
    nextAt: null,
    preview: true,
  }
  const states: Record<string, Partial<UiSyncStatus>> = {
    aviso: {},
    saiu: { message: 'Este computador foi desconectado pelo celular. As mensagens já trazidas continuam aqui.' },
    qr: { phase: 'qr', qr: 'recall-preview: este codigo nao conecta nada', consentAt: hoursAgo(0) },
    conectando: { phase: 'conectando', progress: 42, consentAt: hoursAgo(0) },
    conectado: {
      phase: 'conectado',
      account: { name: 'Marina', phone: '+55 11 90000-0000' },
      consentAt: hoursAgo(30),
      lastPass: { at: hoursAgo(2), added: 37, merged: 112, chats: 3, error: null },
      sinceLastPass: 4,
      nextAt: new Date(now + 4 * 3600_000).toISOString(),
    },
    erro: {
      phase: 'erro',
      message: 'O WhatsApp recusou a conexão. Pode ser uma restrição no número: confira o WhatsApp no celular antes de tentar de novo.',
      account: { name: 'Marina', phone: '+55 11 90000-0000' },
      consentAt: hoursAgo(30),
      lastPass: { at: hoursAgo(20), added: 12, merged: 0, chats: 2, error: null },
    },
  }
  let status: UiSyncStatus = { ...base, ...(states[state] ?? {}) }
  const update = (patch: Partial<UiSyncStatus>) => ((status = { ...status, ...patch }), changed())

  return {
    'sync:status': () => status,
    'sync:chats': () => (status.phase === 'conectado' || status.phase === 'erro' ? chats : []),
    'sync:connect': () => (update({ phase: 'qr', qr: 'recall-preview: este codigo nao conecta nada', consentAt: new Date().toISOString() }), status),
    'sync:cancel': () => update({ phase: 'desligado', qr: null }),
    'sync:choose'(jid, on) {
      const c = chats.find((x) => x.jid === jid)
      if (c) c.selected = on
      update({ selected: chats.filter((x) => x.selected).length })
    },
    'sync:now': () => update({ busy: true }),
    'sync:disconnect': () => update({ ...base, phase: 'desligado' }),
  }
}
