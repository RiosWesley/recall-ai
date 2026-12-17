// The whole archive on the list's shared axis: every chat stacked, totals per year, the busiest month. Pure.

export interface Series {
  id: string
  /** messages per 'YYYY-MM' */
  months: Map<string, number>
}

export interface Layer {
  id: string
  /** closed SVG path in a viewBox of axis.length * w by h */
  d: string
}

/** Smooth edge through points, the same S-curves between months the single-chat rivers use. */
function edge(points: [number, number][]): string {
  return points
    .slice(1)
    .map(([x, y], i) => {
      const [x0, y0] = points[i]
      const mx = (x0 + x) / 2
      return ` C ${mx} ${y0}, ${mx} ${y}, ${x} ${y}`
    })
    .join('')
}

/**
 * A stream around the middle line: each month as thick as all its messages, each chat a band of it,
 * stacked in the order given. The busiest month fills the height.
 */
export function stackLayers(axis: string[], series: Series[], w: number, h: number): Layer[] {
  const totals = axis.map((m) => series.reduce((n, s) => n + (s.months.get(m) ?? 0), 0))
  const peak = Math.max(1, ...totals)
  const scale = (h - 2) / peak
  const xs = axis.map((_, i) => i * w + w / 2)
  const floor = totals.map((t) => h / 2 - (t * scale) / 2)
  return series.map((s) => {
    const from = floor.slice()
    const to = axis.map((m, i) => (floor[i] += (s.months.get(m) ?? 0) * scale))
    const near: [number, number][] = xs.map((x, i) => [x, from[i]])
    const far: [number, number][] = xs.map((x, i): [number, number] => [x, to[i]]).reverse()
    return { id: s.id, d: `M ${near[0][0]} ${near[0][1]}${edge(near)} L ${far[0][0]} ${far[0][1]}${edge(far)} Z` }
  })
}

/** Messages per calendar year on the axis, in axis order. */
export function yearTotals(axis: string[], series: Series[]): { year: string; count: number; start: number; span: number }[] {
  const out: { year: string; count: number; start: number; span: number }[] = []
  axis.forEach((m, i) => {
    const year = m.slice(0, 4)
    const n = series.reduce((t, s) => t + (s.months.get(m) ?? 0), 0)
    const last = out.at(-1)
    if (last?.year === year) (last.count += n), last.span++
    else out.push({ year, count: n, start: i, span: 1 })
  })
  return out
}

/** The month with the most messages across every chat, and the chat that wrote most of them. */
export function busiestMonth(series: Series[]): { month: string; count: number; leadId: string } | null {
  const totals = new Map<string, number>()
  for (const s of series) for (const [m, n] of s.months) totals.set(m, (totals.get(m) ?? 0) + n)
  let best: [string, number] | null = null
  for (const [m, n] of totals) if (n > 0 && (!best || n > best[1])) best = [m, n]
  if (!best) return null
  const month = best[0]
  const lead = series.reduce((a, b) => ((b.months.get(month) ?? 0) > (a.months.get(month) ?? 0) ? b : a))
  return { month, count: best[1], leadId: lead.id }
}
