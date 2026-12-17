import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pool } from './handlers.ts'

test('after one item fails, no new item starts and the failure comes out once the others settle', async () => {
  const started: number[] = []
  let inFlight = 0
  let settledBeforeThrow = false
  await assert.rejects(
    pool([1, 2, 3, 4, 5, 6, 7, 8], 3, () => false, async (n) => {
      started.push(n)
      inFlight++
      await new Promise((ok) => setTimeout(ok, n === 2 ? 5 : 20))
      inFlight--
      if (n === 2) throw new Error('falhou')
      settledBeforeThrow = inFlight === 0
    }),
    /falhou/,
  )
  assert.deepEqual(started, [1, 2, 3], 'nothing new starts after the failure')
  assert.ok(settledBeforeThrow)
})
