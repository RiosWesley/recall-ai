import { chatById, data, NOW, type Circle, type Message } from '../../fixtures/index.ts'
import type { Kind, Moment } from './moments'

// Pure geometry for the time axis: months are measured slots, moments sit at
// their exact day, the ribbon's thickness is the month's message count.

export const MONTH_W = 124
export const PAD = 96
/** largest/smallest orb on the line */
const MAX_ORB = 84
const MIN_ORB = 48
export const LABEL_W = 172

export interface Filters {
  personId?: string
  circle?: Circle
  kind?: Kind
}

export const hasFilters = (f: Filters) => Boolean(f.personId || f.circle || f.kind)

const ym = (iso: string) => [Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), Number(iso.slice(8, 10))] as const

// the axis spans whole years around the messages
const first = ym(data.messages[0].at)
const last = ym(data.messages[data.messages.length - 1].at)
export const START_YEAR = first[0]
export const END_YEAR = last[0]
export const YEARS = Array.from({ length: END_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i)
export const MONTHS = YEARS.length * 12
export const TRACK_W = PAD * 2 + MONTHS * MONTH_W

/** x of a date (date-only or datetime string) on the track, by calendar parts, never via UTC parsing */
export function xOf(iso: string): number {
  const [y, m, d] = ym(iso)
  const days = new Date(y, m, 0).getDate()
  return PAD + ((y - START_YEAR) * 12 + m - 1 + (d - 1) / days) * MONTH_W
}

export const yearX = (year: number) => PAD + (year - START_YEAR) * 12 * MONTH_W
export const NOW_X = xOf(NOW)

/** month index (0..MONTHS-1) and the year at a track x */
export function monthAt(x: number) {
  const i = Math.max(0, Math.min(MONTHS - 1, Math.floor((x - PAD) / MONTH_W)))
  return { index: i, year: START_YEAR + Math.floor(i / 12), month: i % 12 }
}

export function matches(m: Moment, f: Filters) {
  return (!f.personId || m.personIds.includes(f.personId)) && (!f.circle || m.circles.includes(f.circle)) && (!f.kind || m.kind === f.kind)
}

/** Messages that belong to the person/circle filter (kind does not narrow messages). */
export function messagesFor(f: Filters): Message[] {
  if (!f.personId && !f.circle) return data.messages
  return data.messages.filter((msg) => {
    const chat = chatById.get(msg.chatId)!
    if (f.circle && chat.circle !== f.circle) return false
    if (f.personId) return msg.senderId === f.personId || (chat.kind === 'direta' && chat.memberIds.includes(f.personId))
    return true
  })
}

export function monthlyCounts(messages: Message[]): number[] {
  const counts = new Array(MONTHS).fill(0)
  for (const msg of messages) {
    const [y, m] = ym(msg.at)
    const i = (y - START_YEAR) * 12 + m - 1
    if (i >= 0 && i < MONTHS) counts[i]++
  }
  return counts
}

/**
 * Closed, smooth ribbon around y=0 whose thickness follows the monthly counts.
 * `scale` maps the busiest month of the *whole* archive, so filtered ribbons stay comparable.
 */
export function ribbonPath(counts: number[], max: number, maxThick: number, minThick = 1.5): string {
  const pts = counts.map((c, i) => [PAD + (i + 0.5) * MONTH_W, minThick / 2 + (Math.pow(c / max, 0.8) * (maxThick - minThick)) / 2] as const)
  const all = [[PAD - MONTH_W / 2, minThick / 2] as const, ...pts, [TRACK_W - PAD + MONTH_W / 2, minThick / 2] as const]
  const edge = (sign: 1 | -1, list: readonly (readonly [number, number])[]) => {
    let d = ''
    for (let i = 0; i < list.length - 1; i++) {
      const [x0, h0] = list[i]
      const [x1, h1] = list[i + 1]
      const mx = (x0 + x1) / 2
      // horizontal tangents at each month: soft, never overshooting
      d += ` C ${mx} ${sign * h0}, ${mx} ${sign * h1}, ${x1} ${sign * h1}`
    }
    return d
  }
  const rev = [...all].reverse()
  return `M ${all[0][0]} ${-all[0][1]}${edge(-1, all)} L ${rev[0][0]} ${rev[0][1]}${edge(1, rev)} Z`
}

export interface Placed {
  moment: Moment
  x: number
  size: number
  /** orb lifted off the line (another orb already sits on that day) */
  lifted: boolean
  side: 'above' | 'below'
  /** free px beside the label before it would touch its neighbour on the same side */
  room: { left: number; right: number }
}

/** Positions for every moment, computed once on the full set so filters never move anything. */
export function placeMoments(moments: Moment[]): Placed[] {
  let prevOnLine: { x: number; r: number } | null = null
  const end = { above: -Infinity, below: -Infinity }
  const last: Partial<Record<Placed['side'], Placed>> = {}
  return moments.map((moment) => {
    const x = xOf(moment.date)
    const size = Math.round(MIN_ORB + moment.weight * (MAX_ORB - MIN_ORB))
    const r = size / 2
    const lifted = prevOnLine !== null && x - prevOnLine.x < prevOnLine.r + r + 8
    const start = x - LABEL_W / 2
    const side: Placed['side'] = lifted ? 'above' : start >= end.below ? 'below' : 'above'
    const p: Placed = { moment, x, size, lifted, side, room: { left: start - end[side], right: Infinity } }
    const prev = last[side]
    if (prev) prev.room.right = p.room.left
    end[side] = x + LABEL_W / 2 + 8
    last[side] = p
    if (!lifted) prevOnLine = { x, r }
    return p
  })
}
