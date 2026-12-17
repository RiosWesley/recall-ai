// One WhatsApp message (as the library hands it over, live or from a history batch) reduced to
// what Recall stores. Pure: the jid book that knows which privacy id is which phone is passed in.
import { mapContent, type Mapped, type WaContent } from './content.ts'
import { mediaToFetch, type MediaToFetch } from './mediaPayload.ts'
import { isGroupJid, isIgnoredJid, isLidJid, isPhoneJid, normalizeJid } from './jid.ts'

export interface SyncMessage extends Mapped {
  /** the conversation, by its canonical jid */
  chatJid: string
  /** WhatsApp's id of the message, unique inside its chat */
  waId: string
  fromMe: boolean
  /** who sent it, by canonical jid; null when it was you */
  senderJid: string | null
  /** the name the sender chose for themselves on WhatsApp */
  pushName: string | null
  /** unix seconds */
  ts: number
  /** a voice note, photo or video to download (mediaDownload.ts) */
  media?: MediaToFetch
}

/** The fields of the library's WAMessage read here. */
export interface WaMessageLike {
  key?: {
    remoteJid?: string | null
    remoteJidAlt?: string | null
    fromMe?: boolean | null
    id?: string | null
    participant?: string | null
    participantAlt?: string | null
  } | null
  /** history batches carry the group sender here instead of in the key */
  participant?: string | null
  messageTimestamp?: number | string | { toNumber(): number } | null
  pushName?: string | null
  message?: WaContent | null
  messageStubType?: number | null
}

/** Knows which privacy id (lid) is which phone jid, as WhatsApp reveals them. */
export interface JidBook {
  /** records that two jids are the same person (one lid, one phone) */
  learn(a: string | null | undefined, b: string | null | undefined): void
  /** the phone jid when known, else the jid itself, device part removed */
  canonical(jid: string): string
}

export function seconds(t: WaMessageLike['messageTimestamp']): number | null {
  if (t === null || t === undefined) return null
  const n = typeof t === 'object' ? t.toNumber() : Number(t)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Pairs a lid with a phone jid when the message carries both forms. */
function learnAlternates(book: JidBook, a: string | null | undefined, b: string | null | undefined) {
  const x = normalizeJid(a)
  const y = normalizeJid(b)
  if (x && y && ((isLidJid(x) && isPhoneJid(y)) || (isPhoneJid(x) && isLidJid(y)))) book.learn(x, y)
}

export function toSyncMessage(m: WaMessageLike, book: JidBook): SyncMessage | null {
  const key = m.key
  const rawChat = normalizeJid(key?.remoteJid)
  if (!key?.id || !rawChat || isIgnoredJid(rawChat)) return null
  const ts = seconds(m.messageTimestamp)
  if (ts === null) return null
  const mapped = mapContent(m.message, m.messageStubType)
  if (!mapped) return null

  learnAlternates(book, key.remoteJid, key.remoteJidAlt)
  learnAlternates(book, key.participant ?? m.participant, key.participantAlt)
  const chatJid = book.canonical(rawChat)
  const fromMe = !!key.fromMe
  let senderJid: string | null = null
  if (!fromMe) {
    const raw = isGroupJid(chatJid) ? normalizeJid(key.participant ?? m.participant) : chatJid
    if (!raw) return null
    senderJid = book.canonical(raw)
  }
  const media = mapped.kind === 'media' ? mediaToFetch(m) : null
  return { ...mapped, chatJid, waId: key.id, fromMe, senderJid, pushName: m.pushName?.trim() || null, ts, ...(media ? { media } : {}) }
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The wall-clock minute an export would show for this moment, 'YYYY-MM-DDTHH:MM', and the seconds.
 * `offsetMinutes` is the local offset from UTC at that moment (-180 for Brasília).
 */
export function wallClock(ts: number, offsetMinutes: number): { at: string; sec: number } {
  const d = new Date((ts + offsetMinutes * 60) * 1000)
  return {
    at: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
    sec: d.getUTCSeconds(),
  }
}

/** This computer's offset at that moment; the export uses the phone's clock, normally the same zone. */
export const localOffset = (ts: number) => -new Date(ts * 1000).getTimezoneOffset()
