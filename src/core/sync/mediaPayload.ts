// What it takes to download a media file WhatsApp announced: the message's key and its media part
// (URL, decryption key, hashes), kept as JSON until the download pass runs. Pure: byte fields go to
// base64 and come back as Buffers, which is what the library's downloader reads.
import { MAX_BYTES } from '../media/store.ts'
import type { ReadableMedia } from '../media/attachments.ts'
import { unwrap, type WaContent } from './content.ts'
import type { WaMessageLike } from './message.ts'

export interface MediaToFetch {
  type: ReadableMedia
  ext: string
  /** bytes WhatsApp says the file has (0 when it did not say) */
  size: number
  /** JSON of { key, message } for the downloader */
  payload: string
  /** over the size limit for its kind: recorded, never downloaded */
  tooLarge: boolean
}

type MediaPart = { mimetype?: string | null; fileLength?: number | string | { toNumber(): number } | null; url?: string | null; directPath?: string | null }

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/ogg': 'opus', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov' }

const length = (v: MediaPart['fileLength']) => (v == null ? 0 : typeof v === 'object' ? v.toNumber() : Number(v) || 0)

/** The media of a message Recall reads (voice notes, photos, videos; not GIFs or stickers), or null. */
export function mediaToFetch(m: WaMessageLike): MediaToFetch | null {
  const c = unwrap(m.message)
  if (!c || !m.key) return null
  const found: [ReadableMedia, keyof WaContent][] = [
    ['audio', 'audioMessage'],
    ['image', 'imageMessage'],
    ['video', 'videoMessage'],
    ['video', 'ptvMessage'],
  ]
  for (const [type, field] of found) {
    const part = c[field] as (MediaPart & { gifPlayback?: boolean | null }) | null | undefined
    if (!part || part.gifPlayback || !(part.url || part.directPath)) continue
    const mime = (part.mimetype ?? '').split(';')[0].trim().toLowerCase()
    const ext = EXT[mime] ?? (type === 'audio' ? 'opus' : type === 'image' ? 'jpg' : 'mp4')
    const size = length(part.fileLength)
    return { type, ext, size, tooLarge: size > MAX_BYTES[type], payload: pack({ key: m.key, message: { [field]: part } }) }
  }
  return null
}

export function pack(value: unknown): string {
  // the raw value: a Buffer has already become {type, data} by the time `v` arrives
  return JSON.stringify(value, function (this: Record<string, unknown>, k: string, v: unknown) {
    const raw = this[k]
    return raw instanceof Uint8Array ? { $bytes: Buffer.from(raw).toString('base64') } : v
  })
}

export function unpack<T>(json: string): T {
  return JSON.parse(json, (_k, v: unknown) => (v && typeof v === 'object' && '$bytes' in v ? Buffer.from((v as { $bytes: string }).$bytes, 'base64') : v)) as T
}
