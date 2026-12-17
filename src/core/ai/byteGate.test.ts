import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createByteGate } from './byteGate.ts'

test('calls wait while the bytes in flight would pass the limit, in arrival order, and one oversized call still runs alone', async () => {
  const gate = createByteGate(10)
  const order: string[] = []
  const a = await gate.acquire(6)
  const b = gate.acquire(6).then((r) => (order.push('b'), r))
  const c = gate.acquire(2).then((r) => (order.push('c'), r))
  await new Promise((ok) => setTimeout(ok, 5))
  assert.deepEqual(order, [])
  a()
  const releaseB = await b
  const releaseC = await c
  assert.deepEqual(order, ['b', 'c'])
  releaseB()
  releaseC()
  const big = await gate.acquire(50)
  let next = false
  const after = gate.acquire(1).then(() => (next = true))
  await new Promise((ok) => setTimeout(ok, 5))
  assert.equal(next, false)
  big()
  await after
})
