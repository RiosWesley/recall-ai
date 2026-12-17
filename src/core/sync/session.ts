// The WhatsApp Web connection, through Baileys (an unofficial client). This is the only module that
// talks to the library. It reads and never writes: no message is sent, nothing is marked as read,
// presence stays off, and the write calls of the socket are replaced by ones that throw, so a
// mistake elsewhere cannot send anything in the person's name.
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import makeWASocket, { Browsers, DisconnectReason, defaultReconnectPolicy, downloadMediaMessage, fetchLatestWaWebVersion, useSqliteAuthState, type BaileysEventMap, type WAMessage, type WASocket } from 'baileys'
import Database from 'better-sqlite3'
import { isIgnoredJid } from './jid.ts'

type ILogger = NonNullable<Parameters<typeof makeWASocket>[0]['logger']>

export type SessionEvent =
  | { type: 'qr'; qr: string }
  | { type: 'connecting' }
  | { type: 'open'; account: { jid: string; name: string | null } }
  | { type: 'closed'; reason: CloseReason; detail: string | null }
  | { type: 'data'; events: Partial<BaileysEventMap> }

/**
 * Why the connection closed for good (reconnectable drops are retried by the library itself):
 * the QR codes ran out, the phone logged this computer out, another session took over, WhatsApp
 * refused the number, or something else.
 */
export type CloseReason = 'qr-expirou' | 'saiu' | 'substituida' | 'recusada' | 'erro' | 'local'

/** Socket calls that write or show you online. Replaced on the socket by ones that throw. */
const WRITE_CALLS = [
  'sendMessage', 'relayMessage', 'readMessages', 'sendReceipt', 'sendReceipts', 'sendPresenceUpdate', 'presenceSubscribe',
  'chatModify', 'star', 'addChatLabel', 'removeChatLabel', 'addMessageLabel', 'removeMessageLabel',
  'updateProfileStatus', 'updateProfileName', 'updateProfilePicture', 'removeProfilePicture', 'updateBlockStatus',
  'groupCreate', 'groupLeave', 'groupUpdateSubject', 'groupUpdateDescription', 'groupParticipantsUpdate', 'groupSettingUpdate',
  'groupInviteCode', 'groupRevokeInvite', 'groupAcceptInvite', 'groupToggleEphemeral', 'rejectCall', 'sendWAMBuffer',
  'newsletterCreate', 'newsletterFollow', 'newsletterUnfollow', 'requestPairingCode',
] as const

function readOnly(sock: WASocket) {
  const target = sock as unknown as Record<string, unknown>
  for (const name of WRITE_CALLS) {
    if (typeof target[name] === 'function') {
      target[name] = () => {
        throw new Error(`Recall só lê o WhatsApp: "${name}" está desligado.`)
      }
    }
  }
}

/** The library logs message contents at its lower levels: nothing it says is kept, errors only as a line. */
function quietLogger(onError: (msg: string) => void): ILogger {
  const noop = () => {}
  const logger: ILogger = {
    level: 'error',
    child: () => logger,
    trace: noop,
    debug: noop,
    info: noop,
    warn: noop,
    error: (obj, msg) => onError(msg ?? (obj instanceof Error ? obj.message : 'erro na conexão')),
  }
  return logger
}

const statusOf = (err: unknown) => (err as { output?: { statusCode?: number } } | undefined)?.output?.statusCode

export class WhatsAppSession {
  private sock: WASocket | null = null
  private closeAuth: (() => void) | null = null
  private readonly file: string
  private readonly dir: string
  private readonly emit: (e: SessionEvent) => void
  private readonly logError: (msg: string) => void

  /** `dir` holds the credentials: the app's user data folder, never the repository. */
  constructor(dir: string, emit: (e: SessionEvent) => void, logError: (msg: string) => void = () => {}) {
    this.dir = dir
    this.emit = emit
    this.logError = logError
    this.file = join(dir, 'session.db')
  }

  /** Credentials exist on this computer (the account was paired and not logged out). */
  hasCredentials() {
    return existsSync(this.file)
  }

  get running() {
    return this.sock !== null
  }

  async start() {
    if (this.sock) return
    mkdirSync(this.dir, { recursive: true })
    const auth = await useSqliteAuthState({ dbPath: this.file, database: new Database(this.file) })
    this.closeAuth = auth.close
    const version = await fetchLatestWaWebVersion().then((v) => v.version, () => undefined)
    const sock = makeWASocket({
      auth: auth.state,
      ...(version ? { version } : {}),
      browser: Browsers.windows('Chrome'),
      logger: quietLogger(this.logError),
      autoConnect: false,
      reconnect: defaultReconnectPolicy,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      emitOwnEvents: false,
      generateHighQualityLinkPreview: false,
      shouldIgnoreJid: (jid) => isIgnoredJid(jid),
      // nothing is ever sent, so there is never a message of ours to resend
      getMessage: async () => undefined,
    })
    readOnly(sock)
    this.sock = sock

    sock.ev.process(async (events) => {
      if (events['creds.update']) await auth.saveCreds()
      const update = events['connection.update']
      if (update) this.onConnection(sock, update)
      const { 'connection.update': _c, 'creds.update': _k, ...data } = events
      if (Object.keys(data).length) this.emit({ type: 'data', events: data })
    })
    // settles only when the connection opens or gives up; the events above carry the outcome
    void sock.connect().catch(() => {})
  }

  private onConnection(sock: WASocket, u: BaileysEventMap['connection.update']) {
    if (u.qr) this.emit({ type: 'qr', qr: u.qr })
    if (u.connection === 'connecting') this.emit({ type: 'connecting' })
    if (u.connection === 'open') {
      const me = sock.user
      this.emit({ type: 'open', account: { jid: me?.phoneNumber ?? me?.id ?? '', name: me?.name ?? me?.notify ?? null } })
    }
    if (u.connection !== 'close') return
    const status = statusOf(u.lastDisconnect?.error)
    const initiatedBy = u.lastDisconnect?.initiatedBy ?? 'transport'
    const paired = !!sock.authState.creds.me?.id
    // the library retries drops by itself, by this same policy; only the endings it gives up on are reported
    if (defaultReconnectPolicy({ error: u.lastDisconnect?.error, statusCode: status, initiatedBy, attempt: 1, isLoggedIn: paired }) !== false) return
    const reason: CloseReason =
      initiatedBy === 'local' ? 'local'
      : status === DisconnectReason.loggedOut ? 'saiu'
      : status === DisconnectReason.connectionReplaced ? 'substituida'
      : status === DisconnectReason.forbidden || status === DisconnectReason.multideviceMismatch ? 'recusada'
      : !paired ? 'qr-expirou'
      : 'erro'
    this.emit({ type: 'closed', reason, detail: u.lastDisconnect?.error?.message ?? null })
  }

  /** Closes the connection and keeps the credentials. */
  async stop() {
    const sock = this.sock
    this.sock = null
    if (sock) await sock.destroy().catch(() => {})
    this.closeAuth?.()
    this.closeAuth = null
  }

  /** Logs this computer out of the account (when connected) and deletes the credentials. */
  async logout() {
    const sock = this.sock
    if (sock?.status === 'open') await sock.logout().catch(() => {})
    await this.stop()
    this.wipe()
  }

  /** Deletes the credentials from disk. */
  wipe() {
    for (const f of ['session.db', 'session.db-wal', 'session.db-shm']) rmSync(join(this.dir, f), { force: true })
  }

  /** Read-only queries the rest of the connection uses. */
  get api() {
    const sock = this.sock
    if (!sock || sock.status !== 'open') return null
    return {
      groups: () => sock.groupFetchAllParticipating(),
      photoUrl: (jid: string) => sock.profilePictureUrl(jid, 'image', 15000),
      // no reuploadRequest: asking the sender's phone to upload an expired file again would send a message
      downloadMedia: (message: WAMessage) => downloadMediaMessage(message, 'buffer', {}),
    }
  }
}
