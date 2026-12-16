// WhatsApp export parser: Android and iPhone, pt-BR and en, 12h and 24h.
// Pure: text in, messages + lines it could not understand out.

export type MessageKind = 'text' | 'media' | 'system' | 'deleted'
export type MediaType = 'image' | 'video' | 'audio' | 'sticker' | 'gif' | 'document' | 'contact' | 'location' | 'other'

export interface ParsedMessage {
  /** 1-based line where the message starts */
  line: number
  /** wall-clock minute as written in the export, 'YYYY-MM-DDTHH:MM' (no timezone conversion) */
  at: string
  /** seconds when the export has them (iPhone), else null */
  sec: number | null
  /** null for system messages */
  sender: string | null
  kind: MessageKind
  mediaType: MediaType | null
  body: string
}

export interface UnparsedLine {
  line: number
  text: string
}

export interface ParseResult {
  messages: ParsedMessage[]
  unparsed: UnparsedLine[]
  format: { platform: 'android' | 'iphone'; dateOrder: 'dmy' | 'mdy'; clock: '12h' | '24h' } | null
}

// [03/02/2024, 09:12:45] or 03/02/2024 09:12 - or 2/3/24, 9:12 PM -
const HEADER =
  /^(\[)?(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([AaPp])\.?\s?[Mm]\.?)?(?:\]\s*|\s+-\s+)(.*)$/

interface Header {
  line: number
  bracket: boolean
  a: number
  b: number
  year: number
  hour: number
  min: number
  sec: number | null
  ampm: 'a' | 'p' | null
  rest: string
  /** iPhone marks system and attachment lines with U+200E */
  marked: boolean
}

/** Invisible marks WhatsApp adds; narrow and non-breaking spaces become plain spaces. */
const clean = (s: string) => s.replace(/[‎‏‪-‮⁦-⁩﻿]/g, '').replace(/[  ]/g, ' ')

function readHeader(raw: string, line: number): Header | null {
  const m = HEADER.exec(clean(raw))
  if (!m) return null
  return {
    line,
    bracket: !!m[1],
    a: +m[2],
    b: +m[3],
    year: m[4].length === 2 ? 2000 + +m[4] : +m[4],
    hour: +m[5],
    min: +m[6],
    sec: m[7] === undefined ? null : +m[7],
    ampm: m[8] ? (m[8].toLowerCase() as 'a' | 'p') : null,
    rest: m[9],
    marked: /[‎‏]/.test(raw.slice(raw.search(/[\]-]/) + 1)),
  }
}

/** Day/month order is decided once per file: impossible values first, then which order keeps time moving forward. */
function decideOrder(hs: Header[]): 'dmy' | 'mdy' {
  if (hs.some((h) => h.a > 12)) return 'dmy'
  if (hs.some((h) => h.b > 12)) return 'mdy'
  const backwards = (order: 'dmy' | 'mdy') => {
    let n = 0
    for (let i = 1; i < hs.length; i++) if (dateKey(hs[i], order) < dateKey(hs[i - 1], order)) n++
    return n
  }
  const dmy = backwards('dmy')
  const mdy = backwards('mdy')
  if (dmy !== mdy) return dmy < mdy ? 'dmy' : 'mdy'
  // ambiguous: 12h clocks are US exports, everything else defaults to the Brazilian order
  return hs.some((h) => h.ampm) ? 'mdy' : 'dmy'
}

const dateKey = (h: Header, order: 'dmy' | 'mdy') => {
  const [d, mo] = order === 'dmy' ? [h.a, h.b] : [h.b, h.a]
  return h.year * 10000 + mo * 100 + d
}

const pad = (n: number) => String(n).padStart(2, '0')

function toAt(h: Header, order: 'dmy' | 'mdy'): string | null {
  const [d, mo] = order === 'dmy' ? [h.a, h.b] : [h.b, h.a]
  let hour = h.hour
  if (h.ampm === 'p' && hour < 12) hour += 12
  if (h.ampm === 'a' && hour === 12) hour = 0
  const date = new Date(Date.UTC(h.year, mo - 1, d))
  if (mo < 1 || mo > 12 || date.getUTCDate() !== d || hour > 23 || h.min > 59) return null
  return `${h.year}-${pad(mo)}-${pad(d)}T${pad(hour)}:${pad(h.min)}`
}

const MEDIA: [RegExp, MediaType][] = [
  [/^<m[íi]dia oculta>$|^<media omitted>$/i, 'other'],
  [/^(imagem|image) (ocultada|omitida|omitted)$/i, 'image'],
  [/^(v[íi]deo|video) (ocultado|omitido|omitted)$/i, 'video'],
  [/^([áa]udio|audio) (ocultado|omitido|omitted)$/i, 'audio'],
  [/^(figurinha|sticker) (ocultada|omitida|omitted)$/i, 'sticker'],
  [/^gif (ocultado|omitido|omitted)$/i, 'gif'],
  [/^(documento|document) (ocultado|omitido|omitted)$/i, 'document'],
  [/^(cart[ãa]o de contato|contact card) (ocultado|omitido|omitted)$/i, 'contact'],
  [/^(localiza[çc][ãa]o|location): /i, 'location'],
  [/^<(anexado|attached): .+>$/i, 'other'],
  [/\((arquivo anexado|file attached)\)$/i, 'other'],
]

const DELETED = /^(esta mensagem foi apagada|mensagem apagada|voc[êe] apagou esta mensagem|this message was deleted|you deleted this message)\.?$/i

/** System lines that come with no "Sender:" part, or with the chat name as sender on iPhone. */
const SYSTEM =
  /criptografia de ponta|end-to-end encrypted|\b(adicionou|removeu|saiu|entrou usando|criou (o grupo|este grupo)|mudou (o nome|a descri|o [íi]cone|as configura|seu n[úu]mero|para)|agora [ée] admin|added|removed|left|joined using|created (group|this group)|changed (the|this group|their phone)|is now an admin|security code|c[óo]digo de seguran[çc]a)\b/i

function mediaTypeOf(body: string): MediaType | null {
  for (const [re, type] of MEDIA) {
    if (!re.test(body)) continue
    if (type !== 'other') return type
    const file = body.toLowerCase()
    if (/photo|img-|\.(jpe?g|png|webp)\b/.test(file)) return 'image'
    if (/video|vid-|\.(mp4|mov)\b/.test(file)) return 'video'
    if (/audio|ptt-|aud-|\.(opus|m4a|mp3|ogg)\b/.test(file)) return 'audio'
    if (/sticker|stk-|\.webp\b/.test(file)) return 'sticker'
    if (/\.(pdf|docx?|xlsx?|pptx?|txt|zip)\b/.test(file)) return 'document'
    return 'other'
  }
  return null
}

/** Splits "Sender: body"; anything else after the timestamp is a system line. */
function splitSender(h: Header): { sender: string | null; body: string } {
  const rest = clean(h.rest)
  const i = rest.indexOf(': ')
  // a name is short and has no sentence punctuation; system lines can contain ": " later on
  if (i > 0 && i <= 60 && !/[!?"“]/.test(rest.slice(0, i))) {
    const body = rest.slice(i + 2)
    // iPhone groups write system lines as "Group name: ‎Fulano adicionou você"
    if (h.marked && SYSTEM.test(body) && !mediaTypeOf(body)) return { sender: null, body }
    return { sender: rest.slice(0, i).trim(), body }
  }
  if (i === rest.length - 1 || rest.endsWith(':')) return { sender: rest.slice(0, -1).trim(), body: '' }
  return { sender: null, body: rest }
}

function classify(sender: string | null, body: string): Pick<ParsedMessage, 'kind' | 'mediaType'> {
  if (sender === null) return { kind: 'system', mediaType: null }
  if (DELETED.test(body.trim())) return { kind: 'deleted', mediaType: null }
  const mediaType = mediaTypeOf(body.trim())
  if (mediaType) return { kind: 'media', mediaType }
  return { kind: 'text', mediaType: null }
}

export function parseExport(text: string): ParseResult {
  const lines = text.split(/\r\n|\r|\n/)
  const headers: Header[] = []
  const owner: (Header | null)[] = []
  for (let i = 0; i < lines.length; i++) {
    const h = readHeader(lines[i], i + 1)
    if (h) headers.push(h)
    owner.push(h)
  }
  if (!headers.length) {
    return {
      messages: [],
      unparsed: lines.flatMap((t, i) => (t.trim() ? [{ line: i + 1, text: t }] : [])),
      format: null,
    }
  }

  const order = decideOrder(headers)
  const messages: ParsedMessage[] = []
  const unparsed: UnparsedLine[] = []
  let current: ParsedMessage | null = null

  for (let i = 0; i < lines.length; i++) {
    const h = owner[i]
    const at = h && toAt(h, order)
    if (h && at) {
      const { sender, body } = splitSender(h)
      current = { line: h.line, at, sec: h.sec, sender, body, ...classify(sender, body) }
      messages.push(current)
    } else if (current && !h) {
      // continuation of a multi-line message, blank lines included
      current.body += '\n' + clean(lines[i])
    } else if (lines[i].trim()) {
      unparsed.push({ line: i + 1, text: lines[i] })
      if (h) current = null
    }
  }

  for (const m of messages) {
    m.body = m.body.replace(/\s+$/, '')
    // a multi-line body never matches a media placeholder, so classification above stands
  }

  return {
    messages,
    unparsed,
    format: {
      platform: headers.filter((h) => h.bracket).length > headers.length / 2 ? 'iphone' : 'android',
      dateOrder: order,
      clock: headers.some((h) => h.ampm) ? '12h' : '24h',
    },
  }
}
