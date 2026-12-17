// Token-bounded windows of consecutive readable messages, the unit embeddings are made of.
import type { MessageRow } from './messages.ts'
import { shortDate } from './messages.ts'

export interface ChunkDraft {
  messageIds: number[]
  text: string
}

/** ~4 characters per token is close enough for Portuguese chat text. */
export const estimateTokens = (s: string) => Math.ceil(s.length / 4)

const MAX_TOKENS = 320
const MAX_GAP_MS = 4 * 3600_000

const minuteMs = (at: string) => Date.parse(`${at}:00Z`)

export function chunkMessages(chatName: string, rows: MessageRow[]): ChunkDraft[] {
  const chunks: ChunkDraft[] = []
  let cur: { ids: number[]; lines: string[]; tokens: number; last: number } | null = null
  const flush = () => {
    if (cur) chunks.push({ messageIds: cur.ids, text: `Conversa: ${chatName}\n${cur.lines.join('\n')}` })
    cur = null
  }
  for (const m of rows) {
    // media enters as its labelled transcription or description, once a model read it
    if (m.kind !== 'text' && !m.derived) continue
    const line = `${shortDate(m.at)} ${m.sender ?? ''}: ${m.body}`
    const t = estimateTokens(line)
    const at = minuteMs(m.at)
    if (cur && (at - cur.last > MAX_GAP_MS || cur.tokens + t > MAX_TOKENS)) flush()
    cur ??= { ids: [], lines: [], tokens: 0, last: at }
    cur.ids.push(m.id)
    // one very long message still becomes its own chunk, cut to the window
    cur.lines.push(t > MAX_TOKENS ? line.slice(0, MAX_TOKENS * 4) : line)
    cur.tokens += Math.min(t, MAX_TOKENS)
    cur.last = at
  }
  flush()
  return chunks
}
