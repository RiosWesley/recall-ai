// An estimate in words, without false precision: "cerca de US$ 0,40 a 0,80" and "uns 30 a 60 min".
import type { Estimate, Range } from '../../../shared/estimate.ts'

const money = (digits: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const cents = money(2)
const whole = money(0)
const tenths = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** Two significant digits, so a range never pretends to know the third. */
const round2 = (v: number) => (v === 0 ? 0 : Number(v.toPrecision(2)))
const dollars = (v: number) => (v >= 10 ? whole : cents).format(v)

/** "sem custo", "menos de US$ 0,01", "cerca de US$ 0,40" or "cerca de US$ 0,40 a 0,80". */
export function usdRange(r: Range): string {
  if (r.hi <= 0) return 'sem custo'
  if (r.hi < 0.01) return 'menos de US$ 0,01'
  const lo = round2(r.lo)
  const hi = round2(r.hi)
  if (lo < 0.01) return `até US$ ${dollars(hi)}`
  return dollars(lo) === dollars(hi) ? `cerca de US$ ${dollars(hi)}` : `cerca de US$ ${dollars(lo)} a ${dollars(hi)}`
}

/** "menos de 1 min", "uns 30 a 60 min", "uns 2 a 3,5 h". */
export function minutesRange(r: Range): string {
  if (r.hi < 1) return 'menos de 1 min'
  if (r.hi < 90) {
    const lo = Math.max(1, Math.round(r.lo))
    const hi = Math.max(lo, Math.round(r.hi))
    return lo === hi ? `uns ${hi} min` : `uns ${lo} a ${hi} min`
  }
  // half hours are as fine as an estimate of hours gets
  const half = (m: number) => Math.max(0.5, Math.round(m / 30) / 2)
  const lo = half(r.lo)
  const hi = half(r.hi)
  return lo === hi ? `umas ${tenths.format(hi)} h` : `umas ${tenths.format(lo)} a ${tenths.format(hi)} h`
}

/** The estimate in one line: "Cerca de US$ 0,40 a 0,80 · 30 a 60 min". */
export function estimateLine(e: Estimate) {
  const c = estimateCell(e)
  const usd = usdRange(e.usd)
  return `${usd[0].toUpperCase()}${usd.slice(1)} · ${c.time}`
}

/** For a table cell, cost and time apart: "US$ 0,40 a 0,80" and "30 a 60 min". */
export const estimateCell = (e: Estimate) => ({ usd: usdRange(e.usd).replace(/^cerca de /, ''), time: minutesRange(e.minutes).replace(/^(uns|umas) /, '') })
