// Cuts a chat into the pieces enrichment reads. Pieces hang from the calendar (a month; a busy
// month by runs of days; a busy day by parts), so importing newer messages changes only the
// pieces of the months it touches and every message is read exactly once.
import type { MessageRow } from './messages.ts'
import { MEDIA_NOTE } from '../media/content.ts'

export interface Window {
  /** stable name of the piece: '2026-05', '2026-05-12' (from that day on) or '2026-05-12#2' */
  key: string
  rows: MessageRow[]
}

/** A pasted file or log is cut to this many characters when shown to the model. */
export const BODY_CAP = 600
/** A voice note is speech, not a pasted log: its transcription keeps much more (about 3 minutes of talk). */
export const MEDIA_CAP = 3000
const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

const capOf = (m: MessageRow) => (m.derived ? MEDIA_CAP : BODY_CAP)
const cost = (m: MessageRow) => Math.min(m.body.length, capOf(m)) + 20
const total = (rows: MessageRow[]) => rows.reduce((n, m) => n + cost(m), 0)

/** `budget` is in characters of prompt text (about 4 per token). */
export function windows(rows: MessageRow[], budget = 12_000, minMonth = 3): Window[] {
  const out: Window[] = []
  for (const [month, monthRows] of Map.groupBy(rows, (m) => m.at.slice(0, 7))) {
    if (monthRows.length < minMonth) continue
    if (total(monthRows) <= budget) {
      out.push({ key: month, rows: monthRows })
      continue
    }
    let piece: MessageRow[] = []
    const flush = () => {
      if (piece.length) out.push({ key: piece[0].at.slice(0, 10), rows: piece })
      piece = []
    }
    for (const [day, dayRows] of Map.groupBy(monthRows, (m) => m.at.slice(0, 10))) {
      if (total(dayRows) > budget) {
        flush()
        let part: MessageRow[] = []
        let n = 1
        for (const m of dayRows) {
          if (part.length && total(part) + cost(m) > budget) {
            out.push({ key: `${day}#${n++}`, rows: part })
            part = []
          }
          part.push(m)
        }
        out.push({ key: `${day}#${n}`, rows: part })
        continue
      }
      if (total(piece) + total(dayRows) > budget) flush()
      piece.push(...dayRows)
    }
    flush()
  }
  return out
}

/**
 * The piece as the model reads it: one header per day with the weekday (so "sexta" and "ontem"
 * can be turned into dates), then `[m12] 14:03 nome: texto`.
 */
export function windowText(rows: MessageRow[]): string {
  // only pieces with media carry the note, so the prompts of every other piece stay exactly as measured
  const lines: string[] = rows.some((m) => m.derived) ? [`(${MEDIA_NOTE})`] : []
  let day = ''
  for (const m of rows) {
    const d = m.at.slice(0, 10)
    if (d !== day) {
      day = d
      const weekday = WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()]
      lines.push(`=== ${weekday}, ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ===`)
    }
    const body = m.body.length > capOf(m) ? `${m.body.slice(0, capOf(m))} […]` : m.body
    lines.push(`[m${m.id}] ${m.at.slice(11, 16)} ${m.sender ?? 'sistema'}: ${body}`)
  }
  return lines.join('\n')
}
