import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../../db/open.ts'
import { EngineError } from '../engine.ts'
import { usageRecorder } from '../usage.ts'
import { classifyStatus, sseText, strictSchema, type CallUsage } from './client.ts'

async function* chunks(...parts: string[]) {
  for (const p of parts) yield new TextEncoder().encode(p)
}

test('a stream yields the text across split chunks, skips keep-alives and keeps the reported cost', async () => {
  let usage: CallUsage | null = null
  const out: string[] = []
  const body = chunks(
    ': OPENROUTER PROCESSING\n\n',
    'data: {"provider":"Prov","choices":[{"delta":{"content":"Olá"}}]}\n\ndata: {"choices":[{"del',
    'ta":{"content":", mundo"}}]}\n\n',
    'data: {"provider":"Prov","choices":[{"delta":{"content":""}}],"usage":{"prompt_tokens":10,"completion_tokens":4,"cost":0.00002,"prompt_tokens_details":{"cached_tokens":6},"completion_tokens_details":{"reasoning_tokens":1}}}\n\n',
    'data: [DONE]\n\n',
  )
  for await (const piece of sseText(body, (u) => (usage = u))) out.push(piece)
  assert.equal(out.join(''), 'Olá, mundo')
  assert.deepEqual(usage, { provider: 'Prov', input: 10, output: 4, reasoning: 1, cached: 6, costUsd: 0.00002 })
})

test('a provider error inside a stream fails the call as retryable', async () => {
  const body = chunks('data: {"error":{"code":502,"message":"upstream"}}\n\n')
  await assert.rejects(
    async () => {
      for await (const _ of sseText(body, () => {})) void _
    },
    (e: EngineError) => e.code === 'network',
  )
})

test('status codes map to what the jobs do next', () => {
  assert.equal(classifyStatus(401, '').code, 'auth')
  assert.equal(classifyStatus(402, '').code, 'quota')
  assert.equal(classifyStatus(429, '').code, 'quota')
  assert.equal(classifyStatus(503, '').code, 'network')
  assert.equal(classifyStatus(null, 'reset').code, 'network')
  // a request the provider cannot take (bad schema) is not retried
  assert.equal(classifyStatus(400, 'bad schema').code, 'other')
})

test('strict schemas close every object and keep optional properties optional', () => {
  const s = strictSchema({ type: 'object', properties: { a: { type: 'array', items: { type: 'object', properties: { x: { type: 'string' } }, required: [] } } }, required: ['a'] })
  assert.equal(s.additionalProperties, false)
  const item = ((s.properties as Record<string, { items: Record<string, unknown> }>).a.items)
  assert.equal(item.additionalProperties, false)
  assert.deepEqual(item.required, [])
})

test('a reported cost is recorded as is, instead of the list price', () => {
  const db = openDb(':memory:')
  const record = usageRecorder(db, () => '2026-12-17T12:00:00.000Z')
  record({ purpose: 'extracao', model: 'openrouter/deepseek/deepseek-v4.1-flash-1214', tokens: { input: 1_000_000, output: 0 }, costUsd: 0.05 })
  record({ purpose: 'extracao', model: 'openrouter/deepseek/deepseek-v4.1-flash-1214', tokens: { input: 1_000_000, output: 0 } })
  assert.deepEqual(db.prepare('SELECT cost_usd FROM engine_usage ORDER BY id').pluck().all(), [0.05, 0.15])
})
