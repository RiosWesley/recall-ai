import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { GoogleGenAI } from '@google/genai'
import { openDb } from '../db/open.ts'
import { costUsd } from './prices.ts'
import { geminiOver } from './gemini.ts'
import { usageByDay, usageRecorder, usageSummary } from './usage.ts'

test('cost uses the price in force on the call date; unknown model or tokens stay unknown', () => {
  // 3.8 Flash doubles on 2027-01-01
  assert.equal(costUsd('gemini-3.8-flash', '2026-12-31T23:59:59.000Z', 1_000_000, 100_000), 0.75 + 0.375)
  assert.equal(costUsd('gemini-3.8-flash', '2027-01-01T00:00:00.000Z', 1_000_000, 100_000), 1.5 + 0.75)
  assert.equal(costUsd('gemini-embedding-2', '2026-12-16T10:00:00.000Z', 500_000, 0), 0.1)
  assert.equal(costUsd('modelo-sem-preco', '2026-12-16T10:00:00.000Z', 10, 10), null)
  assert.equal(costUsd('gemini-3.5-flash-lite', '2026-12-16T10:00:00.000Z', null, null), null)
})

test('every Gemini call is recorded from its usage metadata and summed per kind of work', async () => {
  const db = openDb(':memory:')
  const times = ['2026-11-30T12:00:00.000Z', '2026-12-02T12:00:00.000Z', '2026-12-03T12:00:00.000Z', '2026-12-04T12:00:00.000Z', '2026-12-05T12:00:00.000Z']
  const record = usageRecorder(db, () => times.shift()!)
  const vec = { values: Array(768).fill(0.1) }
  let embedUsage: unknown = { promptTokenCount: 1000 }
  // stub client with the response shapes @google/genai returns
  const ai = {
    models: { embedContent: async () => ({ embeddings: [vec], usageMetadata: embedUsage }) },
    interactions: {
      create: async (req: { stream?: boolean }) =>
        req.stream
          ? (async function* () {
              yield { event_type: 'step.delta', delta: { type: 'text', text: 'Olá' } }
              yield { event_type: 'interaction.completed', interaction: { usage: { total_input_tokens: 2000, total_output_tokens: 300, total_thought_tokens: 100 } } }
            })()
          : { output_text: '{"summary":"x"}', usage: { total_input_tokens: 4000, total_output_tokens: 200, total_thought_tokens: 50, total_tokens: 4200 } },
    },
  } as unknown as GoogleGenAI
  const engine = geminiOver(ai, record)

  await engine.embed(['a'], 'document', 'indexacao') // November: outside "this month"
  await engine.embed(['b'], 'document', 'indexacao')
  embedUsage = undefined // a response without usage metadata
  await engine.embed(['c'], 'document', 'indexacao')
  await engine.generateStructured({ system: '', prompt: '', schema: {}, purpose: 'resumo' })
  let text = ''
  for await (const t of engine.answerStream({ system: '', prompt: '' })) text += t
  assert.equal(text, 'Olá')

  const all = usageSummary(db, null)
  const idx = all.byPurpose.find((r) => r.purpose === 'indexacao')!
  assert.deepEqual({ ...idx }, { purpose: 'indexacao', calls: 3, input: 2000, output: 0, costUsd: 0.0004, unmeasured: 1, unpriced: 1 })
  const answer = all.byPurpose.find((r) => r.purpose === 'resposta')!
  assert.equal(answer.output, 400) // thinking tokens billed as output
  assert.equal(all.byPurpose.find((r) => r.purpose === 'resumo')!.output, 200) // total_tokens shows output already holds thinking
  assert.equal(answer.costUsd, (2000 * 0.75 + 400 * 3.75) / 1e6)
  assert.equal(all.total.calls, 5)
  assert.equal(all.total.unpriced, 1)

  const december = usageSummary(db, '2026-12-01T03:00:00.000Z')
  assert.equal(december.total.calls, 4)
  assert.equal(december.byPurpose.find((r) => r.purpose === 'indexacao')!.input, 1000)
})

test('cost per day groups by the local calendar day, not the UTC one', () => {
  const db = openDb(':memory:')
  // late evening and just after midnight, local time: two days wherever the machine is
  const times = [new Date(2026, 11, 3, 23, 30), new Date(2026, 11, 4, 0, 30)].map((d) => d.toISOString())
  const record = usageRecorder(db, () => times.shift()!)
  record({ purpose: 'busca', model: 'gemini-embedding-2', tokens: { input: 10, output: 0 } })
  record({ purpose: 'busca', model: 'gemini-embedding-2', tokens: null })
  assert.deepEqual(
    usageByDay(db, null).map((d) => ({ ...d })),
    [
      { day: '2026-12-03', purpose: 'busca', calls: 1, costUsd: 0.000002, unpriced: 0 },
      { day: '2026-12-04', purpose: 'busca', calls: 1, costUsd: 0, unpriced: 1 },
    ],
  )
})
