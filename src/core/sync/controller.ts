// The WhatsApp connection as the app sees it: pairing, the state on screen, which conversations
// are kept, and the sync passes (when the app opens, every few hours while it is open, and on
// demand). New messages are stored as they arrive; a pass makes sure the connection is up, lets
// pending messages arrive, refreshes groups and photos, and writes down what happened.
import { join } from 'node:path'
import type { Db } from '../db/open.ts'
import { enqueueForChat } from '../indexing/handlers.ts'
import { PendingBuffer } from './buffer.ts'
import { createChatRegistry, type SyncChatRow } from './chats.ts'
import { createContactBook } from './contacts.ts'
import { applyEvents } from './events.ts'
import { createIngester } from './ingest.ts'
import { localOffset, wallClock, type SyncMessage } from './message.ts'
import { createParticipantResolver } from './participants.ts'
import { refreshPhotos } from './photos.ts'
import { downloadPendingMedia } from './mediaDownload.ts'
import { unpack } from './mediaPayload.ts'
import type { WAMessage } from 'baileys'
import { createRunLog, type SyncRun, type SyncTrigger } from './runs.ts'
import { ensureSyncSchema, getSetting, setSetting } from './schema.ts'
import { WhatsAppSession, type CloseReason, type SessionEvent } from './session.ts'

export type SyncPhase = 'desligado' | 'qr' | 'conectando' | 'conectado' | 'erro'

export interface SyncState {
  phase: SyncPhase
  /** the code to show while pairing */
  qr: string | null
  account: { jid: string; name: string | null } | null
  /** why the connection is off or failed, in words for the person */
  message: string | null
  /** history the phone is still sending after pairing, 0-100 */
  progress: number | null
  /** a pass is running */
  busy: boolean
  consentAt: string | null
  lastPass: SyncRun | null
  /** messages stored since the last pass ended */
  sinceLastPass: number
  selected: number
  /** when the next periodic pass runs, ISO */
  nextAt: string | null
}

export interface SyncChat extends SyncChatRow {
  /** recent messages waiting in memory, stored if the conversation is chosen now */
  waiting: number
}

export interface SyncDeps {
  db: Db
  /** the app's user data folder: credentials and photos go under it */
  userData: string
  /** messages were stored in these chats (already queued for indexing) */
  onStored(chatIds: number[]): void
  /** the state changed */
  onChange(): void
  log?(msg: string): void
}

/** Daily is the requirement; every six hours keeps a long-open app current without being chatty. */
export const PASS_EVERY_MS = 6 * 3600 * 1000
const OPEN_TIMEOUT_MS = 60_000
/** a pass waits for messages to stop arriving, up to a limit */
const QUIET_MS = 8_000
const SETTLE_MAX_MS = 90_000

const CLOSE_MESSAGES: Record<Exclude<CloseReason, 'local'>, string> = {
  'qr-expirou': 'O código expirou antes de ser lido. Gere outro quando estiver com o celular na mão.',
  saiu: 'Este computador foi desconectado pelo celular. As mensagens já trazidas continuam aqui.',
  substituida: 'Outra conexão do Recall com este número assumiu. Feche a outra e conecte de novo.',
  recusada: 'O WhatsApp recusou a conexão. Pode ser uma restrição no número: confira o WhatsApp no celular antes de tentar de novo.',
  erro: 'A conexão com o WhatsApp caiu e não voltou sozinha.',
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function createSyncController(deps: SyncDeps) {
  const { db } = deps
  ensureSyncSchema(db)
  const dir = join(deps.userData, 'whatsapp')
  const photosDir = join(dir, 'fotos')
  const contacts = createContactBook(db)
  const chats = createChatRegistry(db, contacts)
  const runs = createRunLog(db)
  const buffer = new PendingBuffer()
  const participantFor = createParticipantResolver(db, contacts, () => getSetting(db, 'sync.accountName') ?? null)
  const ingest = createIngester(db, { participantFor, offset: localOffset })

  const live = { phase: 'desligado' as SyncPhase, qr: null as string | null, message: null as string | null, progress: null as number | null, busy: false }
  let lastDataAt = 0
  let nextAt: number | null = null
  let timer: NodeJS.Timeout | null = null
  let openWaiters: { resolve(): void; reject(e: Error): void }[] = []
  let stopping = false
  const touchedByRun = new Map<number, Set<number>>()

  const set = (patch: Partial<typeof live>) => {
    Object.assign(live, patch)
    deps.onChange()
  }

  function store(byChat: Map<string, SyncMessage[]>) {
    const selected = chats.selectedJids()
    const touched = new Set<number>()
    for (const [jid, list] of byChat) {
      if (!selected.has(jid)) {
        list.forEach((m) => buffer.add(m))
        continue
      }
      const chatId = chats.ensureChat(jid)
      const run = runs.current()
      const r = ingest(chatId, list, run)
      const seen = touchedByRun.get(run) ?? touchedByRun.set(run, new Set()).get(run)!
      const newChat = r.added > 0 && !seen.has(chatId)
      if (newChat) seen.add(chatId)
      runs.count(run, r.added, r.merged, newChat ? 1 : 0)
      if (r.added) touched.add(chatId)
    }
    for (const chatId of touched) enqueueForChat(db, chatId)
    if (touched.size) deps.onStored([...touched])
  }

  const sink = {
    contacts,
    chats,
    onMessages: (byChat: Map<string, SyncMessage[]>) => store(byChat),
    onProgress: (p: number | null) => live.progress !== p && set({ progress: p }),
  }

  function onAccount(account: { jid: string; name: string | null }) {
    const before = getSetting(db, 'sync.account')
    if (before && account.jid && before !== account.jid) {
      // another number: what was chosen and learned belongs to the previous account
      db.transaction(() => {
        db.prepare('DELETE FROM sync_chats').run()
        db.prepare('DELETE FROM sync_contacts').run()
        db.prepare('DELETE FROM sync_participants').run()
      })()
      buffer.clear()
    }
    if (account.jid) setSetting(db, 'sync.account', account.jid)
    if (account.name) setSetting(db, 'sync.accountName', account.name)
  }

  function onSession(e: SessionEvent) {
    if (e.type === 'data') {
      lastDataAt = Date.now()
      db.transaction(() => applyEvents(sink, e.events))()
      deps.onChange()
    } else if (e.type === 'qr') set({ phase: 'qr', qr: e.qr, message: null })
    else if (e.type === 'connecting') set({ phase: 'conectando', qr: null })
    else if (e.type === 'open') {
      onAccount(e.account)
      setSetting(db, 'sync.paired', '1')
      set({ phase: 'conectado', qr: null, message: null })
      openWaiters.forEach((w) => w.resolve())
      openWaiters = []
      void session.api?.groups().then((groups) => {
        chats.record(Object.values(groups).map((g) => ({ jid: g.id, name: g.subject })))
        deps.onChange()
      }, () => {})
    } else if (e.type === 'closed') {
      if (e.reason === 'local' || stopping) return
      if (e.reason === 'saiu') {
        forget()
        buffer.clear()
      }
      const message = e.reason === 'erro' && e.detail ? `${CLOSE_MESSAGES.erro} (${e.detail})` : CLOSE_MESSAGES[e.reason]
      set({ phase: e.reason === 'qr-expirou' || e.reason === 'saiu' ? 'desligado' : 'erro', qr: null, message, progress: null })
      openWaiters.forEach((w) => w.reject(new Error(message)))
      openWaiters = []
      void session.stop()
    }
  }

  const session = new WhatsAppSession(dir, onSession, (m) => deps.log?.(`whatsapp: ${m}`))

  /** Credentials of a finished pairing. A session file left by a pairing that never completed does not count. */
  const paired = () => session.hasCredentials() && getSetting(db, 'sync.paired') === '1'
  const forget = () => {
    session.wipe()
    setSetting(db, 'sync.paired', null)
  }

  function waitOpen(): Promise<void> {
    if (live.phase === 'conectado' && session.api) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Não deu para conectar ao WhatsApp agora. O Recall tenta de novo na próxima sincronização.')), OPEN_TIMEOUT_MS)
      openWaiters.push({ resolve: () => (clearTimeout(t), resolve()), reject: (err) => (clearTimeout(t), reject(err)) })
    })
  }

  /** waits until nothing has arrived for a while: offline messages come in a burst after connecting */
  async function settle() {
    const until = Date.now() + SETTLE_MAX_MS
    while (Date.now() < until && !stopping) {
      if (Date.now() - lastDataAt >= QUIET_MS && live.progress === null) return
      await sleep(1000)
    }
  }

  async function pass(trigger: SyncTrigger) {
    if (live.busy || !paired()) return
    touchedByRun.clear()
    const run = runs.begin(trigger)
    set({ busy: true })
    let error: string | null = null
    try {
      if (!session.running) {
        set({ phase: 'conectando', message: null })
        lastDataAt = Date.now()
        await session.start()
      }
      await waitOpen()
      await settle()
      const api = session.api
      if (api) {
        await refreshPhotos(db, photosDir, { urlOf: api.photoUrl, download: async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer()) }, Math.floor(Date.now() / 1000), () => stopping)
        // voice notes, photos and videos of what was stored; the media job reads them
        const withFiles = await downloadPendingMedia(db, (payload) => api.downloadMedia(unpack<WAMessage>(payload)), () => stopping)
        for (const chatId of withFiles) enqueueForChat(db, chatId)
        if (withFiles.length) deps.onStored(withFiles)
      }
    } catch (err) {
      error = err instanceof Error ? err.message : String(err)
    }
    runs.end(run, error)
    touchedByRun.delete(run)
    set({ busy: false })
  }

  function schedule() {
    if (timer) clearInterval(timer)
    nextAt = Date.now() + PASS_EVERY_MS
    timer = setInterval(() => {
      nextAt = Date.now() + PASS_EVERY_MS
      void pass('periodica')
    }, PASS_EVERY_MS)
    timer.unref?.()
  }

  const recentTexts = (jid: string) =>
    buffer
      .peek(jid)
      .filter((m) => m.kind === 'text')
      .map((m) => ({ at: wallClock(m.ts, localOffset(m.ts)).at, body: m.body }))

  return {
    /** On app start: a paired account connects and runs the opening pass; then every few hours. */
    start() {
      schedule()
      if (!paired() && session.hasCredentials()) forget()
      if (paired()) void pass('abertura')
    },

    async stop() {
      stopping = true
      if (timer) clearInterval(timer)
      await session.stop()
    },

    status(): SyncState {
      return {
        ...live,
        account: paired() && getSetting(db, 'sync.account') ? { jid: getSetting(db, 'sync.account')!, name: getSetting(db, 'sync.accountName') ?? null } : null,
        consentAt: getSetting(db, 'sync.consentAt') ?? null,
        lastPass: runs.lastPass(),
        sinceLastPass: runs.addedSinceLastPass(),
        selected: chats.selectedJids().size,
        nextAt: nextAt && paired() ? new Date(nextAt).toISOString() : null,
      }
    },

    chats: (): SyncChat[] => chats.list().map((c) => ({ ...c, waiting: buffer.count(c.jid) })),

    /** Pairing starts only after the person read the warning and said yes. */
    async connect(accepted: boolean) {
      if (!accepted) throw new Error('Confirme que leu o aviso antes de conectar.')
      setSetting(db, 'sync.consentAt', new Date().toISOString())
      if (session.running) return
      if (paired()) return void pass('manual')
      set({ phase: 'conectando', message: null, qr: null })
      await session.start()
      // the first pass runs once the phone confirms the pairing
      void waitOpen().then(() => pass('manual'), () => {})
    },

    /** Stops pairing before the code is read. */
    async cancel() {
      if (paired() && live.phase !== 'qr') return
      await session.stop()
      forget()
      set({ phase: 'desligado', qr: null, message: null })
    },

    /** Keeps a conversation in sync or stops; choosing it stores what is waiting in memory right away. */
    choose(jid: string, on: boolean) {
      chats.choose(jid, on, on ? recentTexts(jid) : [])
      if (on) {
        const waiting = buffer.take(jid)
        if (waiting.length) store(new Map([[jid, waiting]]))
      }
      deps.onChange()
    },

    syncNow: () => pass('manual'),

    /** Logs this computer out of WhatsApp and deletes the credentials. Messages already stored stay. */
    async disconnect() {
      stopping = true
      try {
        await session.logout()
      } finally {
        stopping = false
        forget()
      }
      // the account id stays, only to notice if a different number connects next
      buffer.clear()
      set({ phase: 'desligado', qr: null, message: null, progress: null, busy: false })
    },

    photosDir,
  }
}

export type SyncController = ReturnType<typeof createSyncController>
