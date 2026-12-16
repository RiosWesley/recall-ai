import type { Purpose, UsageDay } from '../../../../../../shared/api.ts'
import { LABELS, formatDay, int, known, axisUsd, usd } from './format'

const W = 680
const H = 168
const PAD = { top: 12, right: 4, bottom: 22, left: 52 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom

/** Smallest 1, 2 or 5 times a power of ten at or above v. */
function niceCeil(v: number) {
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 5, 10].map((m) => m * p).find((x) => x >= v)!
}

interface Day {
  day: string
  parts: { purpose: Purpose; cost: number; calls: number; unpriced: number }[]
  cost: number
  calls: number
  unpriced: number
}

/** Stacked bars of cost per local day, costliest kind of work at the base. Plain SVG. */
export function DailyCostChart({ days, byDay, colors }: { days: string[]; byDay: UsageDay[]; colors: Map<Purpose, string> }) {
  const order = [...colors.keys()]
  const rows: Day[] = days.map((day) => {
    const lines = byDay.filter((d) => d.day === day).sort((a, b) => order.indexOf(a.purpose) - order.indexOf(b.purpose))
    return {
      day,
      parts: lines.map((l) => ({ purpose: l.purpose, cost: l.costUsd, calls: l.calls, unpriced: l.unpriced })),
      cost: lines.reduce((s, l) => s + l.costUsd, 0),
      calls: lines.reduce((s, l) => s + l.calls, 0),
      unpriced: lines.reduce((s, l) => s + l.unpriced, 0),
    }
  })
  const max = Math.max(...rows.map((r) => r.cost))
  const top = max > 0 ? niceCeil(max) : 1
  const y = (v: number) => PAD.top + PLOT_H - (v / top) * PLOT_H
  const slot = PLOT_W / rows.length
  const barW = Math.max(1, Math.min(slot * 0.64, 16))
  const ticks = [0, Math.floor((rows.length - 1) / 2), rows.length - 1].filter((v, i, a) => a.indexOf(v) === i)

  return (
    <svg className="aj-usage__chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Valor por dia">
      {max > 0 &&
        [top, top / 2].map((v) => (
          <g key={v}>
            <line className="aj-usage__grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
            <text className="aj-usage__axis" x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end">
              {axisUsd(v)}
            </text>
          </g>
        ))}
      <line className="aj-usage__base" x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} />
      {rows.map((r, i) => {
        const x = PAD.left + i * slot + (slot - barW) / 2
        let acc = 0
        return (
          <g key={r.day} className="aj-usage__day">
            <title>{`${formatDay(r.day)} · ${r.calls ? `${known(usd(r.cost), r.unpriced, r.calls)} · ${int(r.calls)} ${r.calls === 1 ? 'chamada' : 'chamadas'}` : 'sem chamadas'}${r.parts.length > 1 ? `\n${r.parts.map((p) => `${LABELS[p.purpose] ?? p.purpose}: ${known(usd(p.cost), p.unpriced, p.calls)}`).join('\n')}` : ''}`}</title>
            <rect className="aj-usage__hit" x={PAD.left + i * slot} y={PAD.top} width={slot} height={PLOT_H} />
            {r.parts.map((p) => {
              const y0 = y(acc)
              acc += p.cost
              return p.cost > 0 && <rect key={p.purpose} x={x} y={y(acc)} width={barW} height={y0 - y(acc)} fill={colors.get(p.purpose)} />
            })}
            {/* calls whose cost is unknown are drawn as a mark on the base, never as a zero */}
            {r.calls > 0 && r.unpriced === r.calls && <line className="aj-usage__unknown" x1={x} x2={x + barW} y1={y(0) - 1.5} y2={y(0) - 1.5} />}
          </g>
        )
      })}
      {ticks.map((i) => {
        // the ends align with the plot edges so their labels never clip
        const anchor = rows.length === 1 || (i > 0 && i < rows.length - 1) ? 'middle' : i === 0 ? 'start' : 'end'
        const x = PAD.left + i * slot + (anchor === 'middle' ? slot / 2 : anchor === 'end' ? slot : 0)
        return (
          <text key={i} className="aj-usage__axis" x={x} y={H - 6} textAnchor={anchor}>
            {formatDay(rows[i].day)}
          </text>
        )
      })}
    </svg>
  )
}
