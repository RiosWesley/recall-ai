// What a WhatsApp message says, in the same terms the export parser uses (kind, media type, body),
// so a message brought by the connection and the same one read from an export can be compared.
// Only what a person wrote or sent is kept: reactions, edits, receipts, polls votes and other
// protocol traffic return null.
import type { MediaType, MessageKind } from '../import/parse.ts'

/** The parts of WhatsApp's message protobuf read here; everything else is ignored. */
export interface WaContent {
  conversation?: string | null
  extendedTextMessage?: { text?: string | null } | null
  imageMessage?: Captioned | null
  videoMessage?: (Captioned & { gifPlayback?: boolean | null }) | null
  ptvMessage?: Captioned | null
  audioMessage?: object | null
  stickerMessage?: object | null
  lottieStickerMessage?: object | null
  documentMessage?: (Captioned & { fileName?: string | null }) | null
  documentWithCaptionMessage?: Wrapper | null
  contactMessage?: { displayName?: string | null } | null
  contactsArrayMessage?: { displayName?: string | null } | null
  locationMessage?: { degreesLatitude?: number | null; degreesLongitude?: number | null; name?: string | null } | null
  liveLocationMessage?: object | null
  pollCreationMessage?: Poll | null
  pollCreationMessageV2?: Poll | null
  pollCreationMessageV3?: Poll | null
  ephemeralMessage?: Wrapper | null
  viewOnceMessage?: Wrapper | null
  viewOnceMessageV2?: Wrapper | null
  viewOnceMessageV2Extension?: Wrapper | null
  [other: string]: unknown
}
interface Captioned {
  caption?: string | null
}
interface Wrapper {
  message?: WaContent | null
}
interface Poll {
  name?: string | null
  options?: { optionName?: string | null }[] | null
}

export interface Mapped {
  kind: MessageKind
  mediaType: MediaType | null
  body: string
}

/** WhatsApp's stub for a message deleted for everyone (proto.WebMessageInfo.StubType.REVOKE). */
export const STUB_REVOKE = 1

/** What an Android export in Portuguese writes for a media message that was not exported. */
export const MEDIA_PLACEHOLDER = '<Mídia oculta>'

const WRAPPERS = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'documentWithCaptionMessage'] as const

/** Opens the envelopes (disappearing, view once, document with caption) down to the content. */
export function unwrap(content: WaContent | null | undefined): WaContent | null {
  let c = content ?? null
  for (let depth = 0; c && depth < 5; depth++) {
    const inner = WRAPPERS.map((k) => (c![k] as Wrapper | null | undefined)?.message).find(Boolean)
    if (!inner) break
    c = inner
  }
  return c
}

const text = (s: string | null | undefined) => (s ?? '').replace(/\r\n?/g, '\n').replace(/\s+$/, '')
const media = (mediaType: MediaType, caption?: string | null): Mapped => ({ kind: 'media', mediaType, body: text(caption) || MEDIA_PLACEHOLDER })

/**
 * Maps one message's content. `stubType` is the message's stub, used only to see a message that was
 * deleted for everyone (it arrives with no content). Returns null for anything that is not a message
 * a person sent.
 */
export function mapContent(content: WaContent | null | undefined, stubType?: number | null): Mapped | null {
  if (stubType === STUB_REVOKE) return { kind: 'deleted', mediaType: null, body: 'Mensagem apagada' }
  const c = unwrap(content)
  if (!c) return null
  if (typeof c.conversation === 'string' && c.conversation.trim()) return { kind: 'text', mediaType: null, body: text(c.conversation) }
  if (c.extendedTextMessage?.text?.trim()) return { kind: 'text', mediaType: null, body: text(c.extendedTextMessage.text) }
  if (c.imageMessage) return media('image', c.imageMessage.caption)
  if (c.videoMessage) return media(c.videoMessage.gifPlayback ? 'gif' : 'video', c.videoMessage.caption)
  if (c.ptvMessage) return media('video', c.ptvMessage.caption)
  if (c.audioMessage) return media('audio')
  if (c.stickerMessage || c.lottieStickerMessage) return media('sticker')
  if (c.documentMessage) return media('document', c.documentMessage.caption)
  if (c.contactMessage || c.contactsArrayMessage) return media('contact')
  if (c.locationMessage) {
    const { degreesLatitude: lat, degreesLongitude: lng } = c.locationMessage
    // the export writes "localização: https://maps.google.com/?q=lat,lng"
    return { kind: 'media', mediaType: 'location', body: lat != null && lng != null ? `localização: https://maps.google.com/?q=${lat},${lng}` : MEDIA_PLACEHOLDER }
  }
  if (c.liveLocationMessage) return media('location')
  const poll = c.pollCreationMessage ?? c.pollCreationMessageV2 ?? c.pollCreationMessageV3
  if (poll?.name) {
    const options = (poll.options ?? []).map((o) => o.optionName).filter(Boolean)
    return { kind: 'text', mediaType: null, body: [`ENQUETE:`, text(poll.name), ...options.map((o) => `OPÇÃO: ${o}`)].join('\n') }
  }
  return null
}
