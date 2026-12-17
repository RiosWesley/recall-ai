import { test } from 'node:test'
import assert from 'node:assert/strict'
import { busiestMonth, stackLayers, yearTotals } from './archive.ts'

const series = (id: string, counts: Record<string, number>) => ({ id, months: new Map(Object.entries(counts)) })
const axis = ['2024-11', '2024-12', '2025-01', '2025-02']
const a = series('a', { '2024-11': 2, '2025-01': 6 })
const b = series('b', { '2024-12': 1, '2025-01': 2, '2025-02': 4 })

/** y of each point a layer's path passes through: the near edge left to right, then the far edge right to left */
const ys = (d: string) =>
  d
    .split(/[MLCZ]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => Number(seg.split(/[ ,]+/).at(-1)))

test('layers stack without gaps and the busiest month fills the height, centred', () => {
  const [la, lb] = stackLayers(axis, [a, b], 10, 100)
  const aNear = ys(la.d).slice(0, 4)
  const aEnd = ys(la.d).slice(4).reverse()
  const bNear = ys(lb.d).slice(0, 4)
  const bEnd = ys(lb.d).slice(4).reverse()
  // b starts where a ends, month by month
  assert.deepEqual(bNear, aEnd)
  // January holds 8 of 8, the peak: from 1 to 99, around the middle
  assert.equal(aNear[2], 1)
  assert.equal(bEnd[2], 99)
  // a month a did not write in is a band of no thickness
  assert.equal(aNear[1], aEnd[1])
})

test('years sum every chat and span their months on the axis', () => {
  assert.deepEqual(yearTotals(axis, [a, b]), [
    { year: '2024', count: 3, start: 0, span: 2 },
    { year: '2025', count: 12, start: 2, span: 2 },
  ])
})

test('the busiest month names the chat that wrote most of it', () => {
  assert.deepEqual(busiestMonth([a, b]), { month: '2025-01', count: 8, leadId: 'a' })
  assert.equal(busiestMonth([series('c', {})]), null)
})
