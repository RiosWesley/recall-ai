// How an export names the file a message carried, and what kind of media a file is. Pure.
import { extname } from 'node:path'

/** The media Recall reads; other attachments (stickers, documents, contacts) keep only their line. */
export type ReadableMedia = 'audio' | 'image' | 'video'

// Android: "IMG-20240501-WA0001.jpg (arquivo anexado)" / "(file attached)", caption on the lines below.
const ANDROID = /^(.+?\.[A-Za-z0-9]{2,5}) \((?:arquivo anexado|file attached)\)/
// iPhone: "<anexado: 00000012-PHOTO-2024-05-01-14-31-05.jpg>" / "<attached: ...>"
const IPHONE = /<(?:anexado|attached): ([^>]+\.[A-Za-z0-9]{2,5})>/

/** The attached file's name written in a message body, or null when the body names none. */
export function attachmentName(body: string): string | null {
  const first = body.split('\n', 1)[0].trim()
  const m = ANDROID.exec(first) ?? IPHONE.exec(first)
  return m ? m[1].trim() : null
}

/**
 * What the person wrote with the media (the caption), without the file marker or the placeholder an
 * export writes in its place. Empty when there is none.
 */
export function captionOf(body: string): string {
  const lines = body.split('\n')
  const first = lines[0].trim()
  const rest = lines.slice(1).join('\n').trim()
  if (ANDROID.test(first)) return [first.replace(ANDROID, '').trim(), rest].filter(Boolean).join('\n')
  if (IPHONE.test(first)) return [first.replace(IPHONE, '').trim(), rest].filter(Boolean).join('\n')
  if (/^<m[íi]dia oculta>$|^<media omitted>$/i.test(first)) return rest
  if (/^(imagem|image|v[íi]deo|video|[áa]udio|audio|figurinha|sticker|gif|documento|document) (ocultad[oa]|omitid[oa]|omitted)$/i.test(first)) return rest
  return body.trim()
}

const BY_EXT: Record<string, { type: ReadableMedia; mime: string }> = {
  '.jpg': { type: 'image', mime: 'image/jpeg' },
  '.jpeg': { type: 'image', mime: 'image/jpeg' },
  '.png': { type: 'image', mime: 'image/png' },
  '.webp': { type: 'image', mime: 'image/webp' },
  '.heic': { type: 'image', mime: 'image/heic' },
  '.opus': { type: 'audio', mime: 'audio/ogg' },
  '.ogg': { type: 'audio', mime: 'audio/ogg' },
  '.m4a': { type: 'audio', mime: 'audio/m4a' },
  '.mp3': { type: 'audio', mime: 'audio/mpeg' },
  '.aac': { type: 'audio', mime: 'audio/aac' },
  '.wav': { type: 'audio', mime: 'audio/wav' },
  '.amr': { type: 'audio', mime: 'audio/amr' },
  '.mp4': { type: 'video', mime: 'video/mp4' },
  '.mov': { type: 'video', mime: 'video/quicktime' },
  '.3gp': { type: 'video', mime: 'video/3gpp' },
  '.webm': { type: 'video', mime: 'video/webm' },
}

/**
 * The readable kind and MIME type of a file, by name; null for what Recall does not read. A sticker
 * (STK-..., *.webp from a sticker) is not read: it says little and there are many of them.
 */
export function mediaKindOf(fileName: string): { type: ReadableMedia; mime: string; ext: string } | null {
  if (/^STK-|-STICKER-/i.test(fileName)) return null
  const ext = extname(fileName).toLowerCase()
  const k = BY_EXT[ext]
  return k ? { ...k, ext: ext.slice(1) } : null
}

export const mimeOfExt = (ext: string) => BY_EXT[`.${ext.toLowerCase()}`]?.mime ?? 'application/octet-stream'
export const typeOfExt = (ext: string): ReadableMedia | null => BY_EXT[`.${ext.toLowerCase()}`]?.type ?? null
