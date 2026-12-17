import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MEASURED, activeMinutes, correctedRates, estimate, workLeftOf, type Range } from './estimate.ts'
import { minutesRange, usdRange } from '../renderer/src/lib/estimateText.ts'

const near = (a: Range, b: Range) => assert.ok(Math.abs(a.lo - b.lo) < 1e-9 && Math.abs(a.hi - b.hi) < 1e-9, `${JSON.stringify(a)} != ${JSON.stringify(b)}`)
const none = { reader: false, geminiKey: false }
const DAY = '2026-12-17'

test('10,000 messages in the economical mode: the measured cost and time ranges, and media waits with neither reader nor Gemini key', () => {
  const e = estimate('economico', { messages: 10_000, embedMessages: 10_000, mediaFiles: 40 }, MEASURED.economico, none, DAY)
  near(e.usd, { lo: 0.25, hi: 0.47 })
  near(e.minutes, { lo: 10_000 / 530, hi: 10_000 / 270 })
  assert.equal(e.mediaWaiting, 40)
  assert.equal(e.priceRise, null)

  // with a Gemini key the media is read there, on Flex: half the cloud price per file, and it takes time
  const g = estimate('economico', { messages: 10_000, embedMessages: 10_000, mediaFiles: 40 }, MEASURED.economico, { reader: false, geminiKey: true }, DAY)
  assert.equal(g.mediaWaiting, 0)
  assert.ok(g.usd.lo > e.usd.lo && g.minutes.hi > e.minutes.hi)
  assert.equal(g.priceRise, '2027-01-01')
})

test('the cloud adds the vectors, and its estimate doubles with the Gemini price of 2027', () => {
  const work = { messages: 1000, embedMessages: 1000, mediaFiles: 0 }
  const now = estimate('nuvem', work, MEASURED.nuvem, none, DAY)
  near(now.usd, { lo: 0.146 * 0.8 + 0.005, hi: 0.146 * 1.2 + 0.005 })
  assert.equal(now.priceRise, '2027-01-01')
  const later = estimate('nuvem', work, MEASURED.nuvem, none, '2027-01-02')
  near(later.usd, { lo: 0.146 * 0.8 * 2 + 0.005, hi: 0.146 * 1.2 * 2 + 0.005 })
  assert.equal(later.priceRise, null)
  // local costs nothing; vectors alone take their own, quicker time
  assert.equal(estimate('local', work, MEASURED.local, none, DAY).usd.hi, 0)
  const vectors = estimate('misto', { messages: 0, embedMessages: 6000, mediaFiles: 0 }, MEASURED.misto, none, DAY)
  assert.ok(vectors.minutes.hi < 6000 / MEASURED.misto.perMinute.lo)
})

test('the estimate corrects itself from enough of the person’s own records, and only then', () => {
  const few = correctedRates([{ family: 'openrouter', messages: 500, readUsd: 1, minutes: 10 }], 'economico')
  assert.deepEqual(few.economico, MEASURED.economico)

  const own = correctedRates([{ family: 'openrouter', messages: 5000, readUsd: 0.2, minutes: 10 }], 'economico')
  near(own.economico.readUsd, { lo: 0.04 * 0.8, hi: 0.04 * 1.2 })
  near(own.economico.perMinute, { lo: 400, hi: 600 })
  assert.equal(own.economico.basis, 'seu-uso')
  assert.deepEqual(own.nuvem, MEASURED.nuvem)

  // Gemini records made in misto are Flex prices: the cloud is twice that, and keeps its measured speed
  const mixed = correctedRates([{ family: 'gemini', messages: 4000, readUsd: 0.3, minutes: 8 }], 'misto')
  near(mixed.misto.readUsd, { lo: 0.075 * 0.8, hi: 0.075 * 1.2 })
  near(mixed.nuvem.readUsd, { lo: 0.15 * 0.8, hi: 0.15 * 1.2 })
  assert.deepEqual(mixed.nuvem.perMinute, MEASURED.nuvem.perMinute)
  near(mixed.misto.perMinute, { lo: 400, hi: 600 })

  // local stays free whatever was recorded
  assert.equal(correctedRates([{ family: 'local', messages: 3000, readUsd: 5, minutes: 6 }], 'local').local.readUsd.hi, 0)
})

test('busy time counts the gaps between calls, and a long pause only as two minutes', () => {
  const min = 60_000
  assert.equal(activeMinutes([0, 1 * min, 2 * min, 60 * min, 61 * min]), 1 + 1 + 2 + 1)
  assert.equal(activeMinutes([]), 0)
})

test('ranges are written without false precision', () => {
  assert.equal(usdRange({ lo: 0.4012, hi: 0.8049 }), 'cerca de US$ 0,40 a 0,80')
  assert.equal(usdRange({ lo: 0, hi: 0 }), 'sem custo')
  assert.equal(usdRange({ lo: 0.001, hi: 0.004 }), 'menos de US$ 0,01')
  assert.equal(usdRange({ lo: 0.004, hi: 0.03 }), 'até US$ 0,03')
  assert.equal(usdRange({ lo: 12.3, hi: 18.7 }), 'cerca de US$ 12 a 19')
  assert.equal(minutesRange({ lo: 29.6, hi: 60.2 }), 'uns 30 a 60 min')
  assert.equal(minutesRange({ lo: 0.1, hi: 0.6 }), 'menos de 1 min')
  assert.equal(minutesRange({ lo: 100, hi: 215 }), 'umas 1,5 a 3,5 h')
})

test('what a chat has left comes from its jobs: the furthest-behind reading, the vectors and the media files', () => {
  const job = (kind: string, status: string, done = 0, total = 0) => ({ kind, status, done, total })
  assert.deepEqual(
    workLeftOf([job('extract', 'running', 3, 4), job('summarize', 'queued'), job('embed', 'done', 5, 5), job('media', 'queued')], 2000, 12),
    { messages: 2000, embedMessages: 0, mediaFiles: 12 },
  )
  assert.deepEqual(workLeftOf([job('extract', 'running', 3, 4), job('summarize', 'done', 2, 2), job('embed', 'queued')], 2000, 0), {
    messages: 500,
    embedMessages: 2000,
    mediaFiles: 0,
  })
  assert.equal(workLeftOf([job('extract', 'done', 4, 4), job('index', 'queued'), job('media', 'done')], 2000, 7), null)
})
