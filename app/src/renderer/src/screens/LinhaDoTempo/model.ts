import type { Moment } from './moments'

// Pure geometry for the time axis: months are measured slots, moments sit at
// their exact day, the ribbon's thickness is the month's message count.
// The axis spans whole years around the stored messages.

export const PAD = 96
/** largest/smallest orb on the line: importance reads as size, and size as nearness */
export const MAX_ORB = 168
export const MIN_ORB = 44
export const LABEL_W = 172

export interface Filters {
  personId?: string
}

export const hasFilters = (f: Filters) => Boolean(f.personId)

const ym = (iso: string) => [Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), Number(iso.slice(8, 10))] as const

export interface Axis {
  /** px per month */
  monthW: number
  startYear: number
  endYear: number
  years: number[]
  months: number
  trackW: number
  /** x of today, when today falls on the axis */
  nowX: number | null
  /** x of a date (date-only or datetime string), by calendar parts, never via UTC parsing */
  xOf(iso: string): number
  yearX(year: number): number
  /** month index (0..months-1) and the year at a track x */
  monthAt(x: number): { index: number; year: number; month: number }
  /** month counts laid on this axis */
  counts(monthly: { month: string; count: number }[]): number[]
}

/** `eventDates` widen the months so a busy month's moments have room: ~90px per moment in a typical busy month. */
export function makeAxis(firstIso: string, lastIso: string, today: string, eventDates: string[] = []): Axis {
  const startYear = ym(firstIso)[0]
  const endYear = Math.max(startYear, ym(lastIso)[0])
  const months = (endYear - startYear + 1) * 12
  const perMonth = [...Map.groupBy(eventDates, (d) => d.slice(0, 7)).values()].map((l) => l.length).sort((a, b) => a - b)
  const busy = perMonth[Math.floor(perMonth.length * 0.9)] ?? 0
  const MONTH_W = Math.min(480, Math.max(100, busy * 90))
  const xOf = (iso: string) => {
    const [y, m, d] = ym(iso)
    const days = new Date(y, m, 0).getDate()
    return PAD + ((y - startYear) * 12 + m - 1 + (d - 1) / days) * MONTH_W
  }
  const ty = ym(today)[0]
  return {
    monthW: MONTH_W,
    startYear,
    endYear,
    years: Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i),
    months,
    trackW: PAD * 2 + months * MONTH_W,
    nowX: today && ty >= startYear && ty <= endYear ? xOf(today) : null,
    xOf,
    yearX: (year) => PAD + (year - startYear) * 12 * MONTH_W,
    monthAt(x) {
      const i = Math.max(0, Math.min(months - 1, Math.floor((x - PAD) / MONTH_W)))
      return { index: i, year: startYear + Math.floor(i / 12), month: i % 12 }
    },
    counts(monthly) {
      const out = new Array(months).fill(0)
      for (const { month, count } of monthly) {
        const i = (Number(month.slice(0, 4)) - startYear) * 12 + Number(month.slice(5, 7)) - 1
        if (i >= 0 && i < months) out[i] += count
      }
      return out
    },
  }
}

/**
 * Closed, smooth ribbon around y=0 whose thickness follows the monthly counts.
 * `max` is the busiest month of the *whole* archive, so filtered ribbons stay comparable.
 */
export function ribbonPath(axis: Axis, counts: number[], max: number, maxThick: number, minThick = 1.5): string {
  const MONTH_W = axis.monthW
  const pts = counts.map((c, i) => [PAD + (i + 0.5) * MONTH_W, minThick / 2 + (Math.pow(c / max, 0.8) * (maxThick - minThick)) / 2] as const)
  const all = [[PAD - MONTH_W / 2, minThick / 2] as const, ...pts, [axis.trackW - PAD + MONTH_W / 2, minThick / 2] as const]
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
  /** px a lifted orb rises above the line: it rests behind and above the orb already there */
  lift: number
  side: 'above' | 'below'
  /** free px beside the label before it would touch its neighbour on the same side */
  room: { left: number; right: number }
  /** its label would overlap a neighbour's: shown only on hover, focus or selection */
  crowded: boolean
}

/** Positions for every moment, computed once on the full set so filters never move anything. */
export function placeMoments(axis: Axis, moments: Moment[]): Placed[] {
  let prevOnLine: { x: number; r: number; side: Placed['side'] } | null = null
  const end = { above: -Infinity, below: -Infinity }
  const last: Partial<Record<Placed['side'], Placed>> = {}
  const placed = moments.map((moment) => {
    const x = axis.xOf(moment.date)
    const size = Math.round(MIN_ORB + moment.weight ** 1.5 * (MAX_ORB - MIN_ORB))
    const r = size / 2
    const lifted = prevOnLine !== null && x - prevOnLine.x < prevOnLine.r + r + 8
    // it rests just behind and above its neighbour, and clear of that neighbour's label when the label is on top
    const lift = lifted && prevOnLine ? Math.round(prevOnLine.r + r * 0.45 + 16 + (prevOnLine.side === 'above' ? 58 : 0)) : 0
    const start = x - LABEL_W / 2
    const side: Placed['side'] = lifted ? 'above' : start >= end.below ? 'below' : 'above'
    const p: Placed = { moment, x, size, lifted, lift, side, room: { left: start - end[side], right: Infinity }, crowded: false }
    const prev = last[side]
    if (prev) prev.room.right = p.room.left
    end[side] = x + LABEL_W / 2 + 8
    last[side] = p
    if (!lifted) prevOnLine = { x, r, side }
    return p
  })
  for (const p of placed) p.crowded = p.room.left < 0 || p.room.right < 0
  return placed
}

/**
 * The river: the monthly ribbon, sampled every few px, swelling into each orb
 * that sits on it the way liquid climbs a bead on a wet thread.
 */
export function riverPath(axis: Axis, counts: number[], max: number, maxThick: number, beads: { x: number; r: number }[], minThick = 2) {
  const MONTH_W = axis.monthW
  const month = (x: number) => {
    const f = (x - PAD) / MONTH_W - 0.5
    const i = Math.floor(f)
    const t = f - i
    const at = (k: number) => (k < 0 || k >= counts.length ? 0 : Math.pow(counts[k] / max, 0.8))
    const e = t * t * (3 - 2 * t)
    return minThick / 2 + ((at(i) * (1 - e) + at(i + 1) * e) * (maxThick - minThick)) / 2
  }
  const pts: [number, number][] = []
  // a sample every 6px, coarser on very long axes so the path stays light
  const step = Math.max(6, Math.ceil(axis.trackW / 6000))
  for (let x = 0; x <= axis.trackW; x += step) {
    let h = month(x)
    // only beads within reach shape this sample
    for (const b of beads) if (Math.abs(x - b.x) < b.r * 4) h = Math.max(h, b.r * 0.74 * Math.exp(-(((x - b.x) / (b.r * 1.25)) ** 2)))
    pts.push([x, h])
  }
  const top = pts.map(([x, h]) => `${x} ${(-h).toFixed(1)}`).join(' L')
  const bottom = pts.map(([x, h]) => `${x} ${h.toFixed(1)}`)
  return { d: `M${top} L${[...bottom].reverse().join(' L')} Z`, edge: `M${top}`, shade: `M${bottom.join(' L')}` }
}
